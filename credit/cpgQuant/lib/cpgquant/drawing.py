"""How an answer is drawn: columns, charts, tables and words, as a card in cards/ puts them together. It reads an answer and changes nothing in it."""
import math
from dataclasses import dataclass, field, replace

from .calc import CALCS, _clean

__all__ = ["Col", "View", "Words", "Figures", "Line", "Bar", "Dots", "Grid", "Heat", "Bridge", "Slope", "Ranges", "Flow", "drawn"]


# ---------------------------------------------------------------- values
@dataclass(frozen=True)
class Col:
    """A column or a number: where it is in the row, what it is called and how it reads."""
    id: str
    label: str
    show: str = "text"  # text, date, pct, bp, money, num
    digits: int | None = None
    signed: bool = False
    help: str | None = None
    total: bool = False
    red: bool | None = None
    unit: str | None = None

    def but(self, **changes):
        return replace(self, **changes)

    @property
    def factor(self):
        return 100 if self.show == "pct" else 1

    def options(self, grid=False):
        out = {"id": self.id, "label": self.label}
        if self.show in ("text", "date"):
            return out | ({"kind": "date"} if self.show == "date" else {})
        out |= {"kind": "number", "digits": {"pct": 1, "bp": 0, "money": 0, "num": 2}[self.show] if self.digits is None else self.digits}
        unit = self.unit or {"pct": "%", "bp": "bp", "money": "$m"}.get(self.show)
        return out | ({"unit": unit} if unit else {}) | ({"signed": True} if self.signed else {}) | ({"red": self.red} if self.red is not None else {}) | ({"help": self.help} if grid and self.help else {}) | ({"total": True} if grid and self.total else {})


@dataclass(frozen=True)
class View:
    id: str
    title: str
    component: str
    rows: object  # result -> rows
    cols: tuple = ()
    options: dict = field(default_factory=dict)
    note: str | None = None
    wide: bool = False
    empty: str | None = None
    size: str | None = None
    firm: str | None = None  # the column that holds the company a row is about. A press leads to its page
    card: bool = True  # whether its own card shows it. If not, it is for other pages, agents and views people make

    def draw(self, result):
        got = self.rows(result)
        if self.component == "text":
            return got
        factor = {c.id: c.factor for c in self.cols if c.factor != 1}
        out = []
        for r in got or []:
            r = {k: _clean(v) for k, v in r.items()}
            for c in self.cols:
                r.setdefault(c.id, None)  # not reported is empty, not an unknown column
            for k, f in factor.items():
                if isinstance(r.get(k), (int, float)):
                    r[k] *= f
            out.append(r)
        return out


def Words(id, title, write, **more):
    """Markdown written from the result, such as the model with its numbers in it. A card with one ends in its limits alone."""
    return View(id, title, "text", write, wide=True, **more)


def Figures(*cols, id="figures", title="In short", notes=None, rows=None, card=True):
    """A few numbers from the result. `notes` maps a column to a few words, or to a function of the result."""
    def make(r):
        out = []
        for c in cols:
            v = r
            for part in c.id.split("."):
                v = v.get(part) if isinstance(v, dict) else None
            said = (notes or {}).get(c.id)
            said = said(r) if callable(said) else said
            o = c.options()
            out.append({"id": c.id.replace(".", "-"), "label": c.label, "value": _clean(v * c.factor if isinstance(v, (int, float)) and not isinstance(v, bool) else v), **{k: x for k, x in o.items() if k not in ("id", "label", "kind")}, **({"note": said} if said else {}), **({"help": c.help} if c.help else {})})
        return out
    return View(id, title, "figures", make, wide=True, card=card)


def Line(id, title, rows, x, y, series=None, highlight=None, references=None, window=None, date=True, **more):
    o = {"mark": "line", "x": x.options() | ({"scale": "date"} if date else {}), "y": y.options()}
    if not date:
        o["x"].pop("kind", None) if x.show == "text" else None
        o["x"] |= {"scale": "category"} if x.show == "text" else {}
    o |= ({"series": series} if series else {}) | ({"highlight": list(highlight)} if highlight else {}) | ({"references": references} if references else {})
    o |= {"window": [{"label": a, "steps": b} for a, b in window]} if window else {}
    if date:
        o["x"].pop("kind", None)
    return View(id, title, "chart", rows, (x, y), o, **more)


def Bar(id, title, rows, x, y, across=True, sort=None, series=None, highlight=None, references=None, **more):
    o = {"mark": "bar", "x": {"id": x.id, "label": x.label, "scale": "category"}, "y": y.options()} | ({"across": True} if across else {}) | ({"sort": sort} if sort else {})
    o |= ({"series": series} if series else {}) | ({"highlight": list(highlight)} if highlight else {}) | ({"references": references} if references else {})
    return View(id, title, "chart", rows, (x, y), o, **more)


def _stand_out(rows, x, y, name, most=7):
    """Name the dots far from the crowd, and none that would write over another. A press or a pointer names the rest."""
    known = [r for r in rows or [] if all(isinstance(r.get(k), (int, float)) and math.isfinite(r[k]) for k in (x, y))]
    if len(known) > most:
        def place(k):
            v = sorted(r[k] for r in known)
            return v[len(v) // 2], (v[-1] - v[0]) or 1
        (mx, wx), (my, wy) = place(x), place(y)
        chosen = []
        for r in sorted(known, key=lambda r: -math.hypot((r[x] - mx) / wx, (r[y] - my) / wy)):
            if len(chosen) < most and all(abs(r[x] - c[x]) / wx > 0.25 or abs(r[y] - c[y]) / wy > 0.08 for c in chosen):
                chosen.append(r)
    else:
        chosen = known
    return [r | {"standsOut": str(r[name]) if any(r is c for c in chosen) else ""} for r in rows or []]


def Dots(id, title, rows, x, y, names=None, also=(), size=None, highlight=None, series=None, **more):
    if names:
        given, also = rows, (Col(names, "Name" if names == "name" else "Point"), *(c for c in also if c.id != names))
        rows = lambda r: _stand_out(given(r), x.id, y.id, names)
    o = {"mark": "scatter", "x": x.options(), "y": y.options()} | ({"names": "standsOut"} if names else {}) | ({"also": [c.options() for c in also]} if also else {}) | ({"size": size.options()} if size else {})
    o |= ({"series": series} if series else {}) | ({"highlight": list(highlight)} if highlight else {})
    return View(id, title, "chart", rows, (x, y, *also, *((size,) if size else ())), o, **more)


def Grid(id, title, rows, *cols, sort=None, toolbar=False, groups=None, **more):
    o = {"columns": [c.options(grid=True) for c in cols]} | ({"view": {"sort": {"column": sort.lstrip("-"), "desc": sort.startswith("-")}}} if sort else {}) | ({"toolbar": True} if toolbar else {}) | ({"groups": groups} if groups else {})
    return View(id, title, "grid", rows, cols, o, wide=more.pop("wide", True), **more)


def Heat(id, title, rows, row, column, value, order=None, diverging=False, **more):
    v = value.options()
    return View(id, title, "heatmap", rows, (value,), {"row": row, "column": column, "value": v} | ({"diverging": True} if diverging else {}) | ({"order": order} if order else {}), **more)


def _reads(value):
    """How the one measure of a chart reads."""
    return {k: x for k, x in value.options().items() if k not in ("id", "label")}


def Bridge(id, title, rows, value, **more):
    """From one total to the next. Rows have a label, a value and, for what stands on the axis, total. The steps must come to the last total."""
    return View(id, title, "bridge", lambda r: [{"id": x["label"], **x} for x in rows(r)], (value.but(id="value"),), {"value": _reads(value)}, **more)


def Slope(id, title, rows, ends, value, **more):
    """Two moments. Rows have a label, from and to."""
    return View(id, title, "slope", lambda r: [{"id": x["label"], **x} for x in rows(r)], tuple(value.but(id=k) for k in ("from", "to")), {"ends": list(ends), "value": _reads(value)}, **more)


def Ranges(id, title, rows, value, **more):
    """A low, a high and a dot between them. Rows have a label, low, high and value."""
    return View(id, title, "ranges", lambda r: [{"id": x["label"], **x} for x in rows(r)], tuple(value.but(id=k) for k in ("low", "high", "value")), {"value": {"label": value.label, **_reads(value)}}, **more)


def Flow(id, title, rows, value, stages=None, **more):
    """How an amount splits and joins. Rows have from, to and value. A band of nothing is left out."""
    return View(id, title, "flow", lambda r: [{"id": f"{x['from']} {x['to']}", **x} for x in rows(r) if x["value"] > 1e-9], (value.but(id="value"),), {"value": _reads(value)} | ({"stages": list(stages)} if stages else {}), **more)


# ---------------------------------------------------------------- the cards
VIEWS: dict = {}


def drawn(id, *views):
    """Declare how a calculation is drawn, in the order of its card."""
    if id not in CALCS or id in VIEWS:
        raise ValueError(f"{id}: " + ("two cards" if id in VIEWS else "a card without a calculation"))
    VIEWS[id] = views


def views_of(id):
    from . import cards  # noqa: F401  declares them all
    if id not in VIEWS:
        raise ValueError(f"{id} has no card. Say how it is drawn in cards/, with drawn({id!r}, ...)")
    return VIEWS[id]
