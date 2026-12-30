"""Views people and agents make: a calculation, how it is drawn, its settings, and the page it stands on.

A view is a small record. `settle` completes one and refuses what cannot be drawn, for the screen and for an agent alike. Views are
kept beside the receipts of the world that asks, so each desk has its own and the library stays the same for all.
"""
import fcntl
import json
import os
import re
import time
from contextlib import contextmanager
from pathlib import Path

from .calc import CALCS, find, read
from .card import BAG, CARD, draw, glance, settings
from .drawing import Col

WAYS = {"own": "Usual", "grid": "Table", "bars": "Bars across", "columns": "Upright bars", "sides": "Bars side by side", "line": "Lines", "multiples": "Small charts, one each", "stack": "Stacked bars",
        "heatmap": "Heatmap", "dots": "Dots", "treemap": "Treemap", "distribution": "Distribution"}
RANKED = ("bars", "columns", "grid")  # those that can show only the first few rows
ORDERS = {"most": "Largest first", "least": "Smallest first", "own": "As they come"}
WIDTHS = {"half": "Half the page", "full": "The whole page"}


# ---------------------------------------------------------------- what can be drawn, and how
class Data:
    """The rows behind one view of a calculation, and what its columns are."""

    def __init__(self, c, v):
        self.calc, self.view, o = c, v, v.options
        self.plain = v.component in ("grid", "chart", "heatmap")
        self.series, self.x = None, None
        named = lambda id: Col(id, re.sub(r"([A-Z])", r" \1", id).capitalize())
        cols = {k.id: k for k in v.cols}
        if v.component == "heatmap":
            self.x, self.series = o["column"], o["row"]
            cols = {o["row"]: named(o["row"]), o["column"]: named(o["column"])} | cols
        if v.component == "chart" and o["mark"] in ("line", "bar"):
            self.x = o["x"]["id"]
            if o.get("series"):
                self.series = o["series"]
                cols = {self.x: cols[self.x], self.series: named(self.series)} | cols
        self.cols = cols
        self.words = [k for k in cols.values() if k.show == "text"]
        self.numbers = [k for k in cols.values() if k.show not in ("text", "date") and k.id != self.x]

    def ways(self, rows):
        """How these rows can be drawn, the usual way first."""
        out = ["own"]
        if not self.plain or not rows or not self.numbers:
            return out
        o, m = self.view.options, self.numbers[0].id
        differ = lambda id: len({r.get(id) for r in rows})
        positive = lambda id: all((r.get(id) or 0) >= 0 for r in rows) and any((r.get(id) or 0) > 0 for r in rows)
        mine = {"grid": "grid", "heatmap": "heatmap"}.get(self.view.component) or {"line": "line", "scatter": "dots", "bar": "sides" if self.series else "bars" if o.get("across") else "columns"}[o["mark"]]
        if self.series:
            x, s = differ(self.x), differ(self.series)
            once = len({(r.get(self.x), r.get(self.series)) for r in rows}) == len(rows)
            ordered = self.cols[self.x].show != "text"
            out += ["line"] * (ordered and once) + ["multiples"] * (ordered and s <= 24) + ["heatmap"] * (once and x <= 24 and s <= 24)
            out += ["sides"] * (once and s <= 3 and x <= 24) + ["stack"] * (once and s <= 4 and x <= 40 and positive(m))
        elif self.x and self.cols[self.x].show != "text":
            out += ["line"] + ["columns"] * (len(rows) <= 40 and differ(self.x) == len(rows))
        elif self.words and differ(self.words[0].id) == len(rows):
            out += ["bars", "columns"] + ["dots"] * (len(self.numbers) > 1) + ["distribution"] * (len(rows) >= 20)
            out += ["treemap"] * (len(self.words) > 1 and any(positive(k.id) for k in self.numbers))
        return [w for w in dict.fromkeys([*out, "grid"]) if w != mine]


def data_of(c, id=None):
    found = [v for v in c.views if v.component != "text"]
    return Data(c, next((v for v in found if v.id == id), found[0]))


def settle(spec, strict=True, rows=None):
    """A whole view from what was said. `strict` refuses what cannot be, and says what could; without it that falls back to the usual."""
    def one(name, value, offered, usual):
        if value is None or value == "":
            return usual
        if value not in offered:
            if strict:
                raise ValueError(f"{name} is one of: {', '.join(map(str, offered))}")
            return usual
        return value
    id = str(spec.get("calculation") or "").removeprefix(f"{BAG}.")
    c = find(id) if strict or id in CALCS else CALCS["economicCapital"]
    told = {k: v for k, v in (spec.get("settings") or {}).items() if v is not None and v != ""}
    read(c, told)
    views = [v.id for v in c.views if v.component != "text"]
    d = data_of(c, one("data", spec.get("data"), views, views[0]))
    if rows is None:
        rows = glance(c.id, d.view.id, **told)
    way = one("draw", spec.get("draw"), d.ways(rows), "own")
    out = {"calculation": c.id, "data": d.view.id, "draw": way, "settings": told}
    if way not in ("own", "grid"):
        fit = [k.id for k in d.numbers if way not in ("treemap", "stack") or all((r.get(k.id) or 0) >= 0 for r in rows)]
        out["measure"] = one("measure", spec.get("measure"), fit, fit[0])
        if way == "dots":
            rest = [k.id for k in d.numbers if k.id != out["measure"]]
            out["against"] = one("against", spec.get("against"), rest, rest[0])
    if way == "grid" and d.numbers:
        out["measure"] = one("measure", spec.get("measure"), [k.id for k in d.numbers], d.numbers[0].id)
    if way in RANKED and not (d.x and d.cols[d.x].show != "text") and not d.series:
        out["order"] = one("order", spec.get("order"), list(ORDERS), "most" if way != "grid" else "own")
        top = spec.get("top")
        if top is not None and (isinstance(top, bool) or not isinstance(top, (int, float)) or not 1 <= top <= 200):
            if strict:
                raise ValueError("top is a whole number from 1 to 200")
            top = None
        out["top"] = int(top or (15 if way != "grid" else 200))
    return out, d


def rows_of(view, told):
    """What a view draws. `told` are the settings a reader turned on the page; what is null stays as it was kept."""
    spec, d = settle({**view, "settings": {**(view.get("settings") or {}), **{k: v for k, v in told.items() if v is not None}}}, strict=False, rows=[])
    rows = glance(spec["calculation"], spec["data"], **spec["settings"])
    m, order, top = view.get("measure"), view.get("order"), view.get("top")
    if order in ("most", "least") and m:
        rows = sorted((r for r in rows if r.get(m) is not None), key=lambda r: r[m], reverse=order == "most")
    if view.get("draw") in RANKED and top:
        rows = rows[:int(top)]
    if view.get("draw") == "dots" and m:
        from .drawing import _stand_out
        rows = _stand_out(rows, view["against"], m, d.words[0].id)
    return rows


def drawn(spec, d):
    """The component and the options of a view."""
    way, v = spec["draw"], d.view
    if way == "own":
        return v.component, v.options
    if way == "grid":
        o = {k: x for k, x in (v.options.items() if v.component == "grid" else ())}
        return "grid", {"columns": [k.options(grid=True) for k in d.cols.values()]} | {k: x for k, x in o.items() if k in ("toolbar", "groups")} | ({"view": {"sort": {"column": spec["measure"], "desc": spec["order"] == "most"}}} if spec.get("order") in ("most", "least") else {})
    number = lambda id: {k: x for k, x in d.cols[id].options().items() if k != "red"}  # only tables and figures colour what is below zero
    m = number(spec["measure"])
    plain = {k: x for k, x in m.items() if k != "signed"}
    name = d.words[0].id if d.words else d.x
    x = d.x or name
    axis = lambda id, scale=None: {k: s for k, s in d.cols[id].options().items() if k != "kind" or scale != "date"} | ({"scale": scale} if scale else {})
    lines = {"date": "date", "text": "category"}.get(d.cols[x].show)
    if way in ("bars", "columns", "sides"):
        at = x if way != "bars" else name
        return "chart", {"mark": "bar", "x": {"id": at, "label": d.cols[at].label, "scale": "category"}, "y": m} | ({"across": True} if way == "bars" else {}) | ({"series": d.series} if way == "sides" else {})
    if way == "line":
        return "chart", {"mark": "line", "x": axis(x, lines), "y": m} | ({"series": d.series} if d.series else {})
    if way == "multiples":
        return "multiples", {"series": d.series, "value": m}
    if way == "stack":
        return "stack", {"at": x, "part": d.series, "value": plain, "across": d.cols[x].label}
    if way == "heatmap":
        return "heatmap", {"row": d.series, "column": x, "value": m}
    if way == "dots":
        return "chart", {"mark": "scatter", "x": number(spec["against"]), "y": m, "names": "standsOut", "also": [d.cols[name].options()]}
    if way == "treemap":
        return "treemap", {"name": name, "group": d.words[1].id, "size": plain}
    return "distribution", {"value": m, "each": d.cols[name].label.split()[0].lower()}


def usual_title(spec, d):
    c, v = d.calc, d.view
    return c.title if v.component == "figures" or len(c.views) == 1 else f"{c.title}: {v.title[:1].lower()}{v.title[1:]}"


def tile(spec, d, title, wide, steered):
    """A view as a tile. `steered` says which of its settings follow a name on the page."""
    component, options = drawn(spec, d)
    return {"title": title, "component": component, "options": options, "wide": wide, "empty": "No answer with these settings", "opensPage": f"{BAG}.{d.calc.id}/{CARD}",
            "ask": {"arc": BAG, "key": "cpgQuantViewRows", "args": {"view": spec, **{s: f"${name}" for s, name in steered.items()}}}} | ({"note": d.view.note} if d.view.note else {})


# ---------------------------------------------------------------- keeping them
def _file():
    at = os.environ.get("ARC_DATA_DIR") or (os.environ.get("ARC_WORLD") and str(Path(os.environ["ARC_WORLD"]) / "data"))
    if not at:
        raise ValueError("views are kept on a desk. Ask this through one")
    return Path(at) / "cpgquant-views.json"


def kept():
    f = _file()
    return json.loads(f.read_text()) if f.is_file() else {"next": 1, "pages": []}


@contextmanager
def _changing():
    """One change at a time, and never half of one."""
    f = _file()
    with open(f.with_suffix(".lock"), "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        book = kept()
        yield book
        book["pages"] = [p for p in book["pages"] if p["views"]]
        part = f.with_suffix(".part")
        part.write_text(json.dumps(book, indent=1))
        part.replace(f)


def _words(name, value, most=100):
    if not isinstance(value, str) or not value.strip() or len(value) > most or "$" in value:
        raise ValueError(f"{name} is a few words, without a $")
    return value.strip()


def _page(book, said):
    """The page of this name or id, made if there is none."""
    said = _words("page", said, 40)
    for p in book["pages"]:
        if said == p["id"] or said.lower() == p["title"].lower():
            return p
    book["pages"].append({"id": f"p{book['next']}", "title": said, "views": []})
    book["next"] += 1
    return book["pages"][-1]


def _at(book, id):
    for p in book["pages"]:
        for v in p["views"]:
            if v["id"] == id:
                return p, v
    raise ValueError(f"there is no view {id}. Ask cpgQuantViews for those there are")


def save(id=None, view=None, title=None, page=None, newPage=None, width=None, place=None, open=None, remove=False, **more):
    """Add a view, change one, or take one away. `set_x` and `open_x` are how a page's button says settings and open."""
    given = {k[4:]: v for k, v in more.items() if k.startswith("set_") and v is not None}
    shown = {k[5:]: v for k, v in more.items() if k.startswith("open_") and v is not None}
    if odd := [k for k in more if not k.startswith(("set_", "open_"))]:
        raise ValueError(f"cpgQuantViewSave does not take {', '.join(odd)}")
    if width not in (None, *WIDTHS):
        raise ValueError(f"width is one of: {', '.join(WIDTHS)}")
    if id is None and view is None:
        raise ValueError("say which view: a new one as `view`, or the id of one that is kept")
    with _changing() as book:
        stamp = f"{time.time():.3f}"
        if remove:
            p, v = _at(book, id)
            p["views"].remove(v)
            return {"id": id, "stamp": stamp, "said": f"Taken off {p['title']}."}
        old = _at(book, id) if id else None
        base = view or old[1]["view"]
        spec, d = settle({**base, "settings": {**(base.get("settings") or {}), **given}})
        if not rows_of(spec, {}):
            raise ValueError("nothing to draw with these settings")
        ids = [s.id for s in d.calc.settings]
        now = set(open if open is not None else old[1]["open"] if old else [])
        if lost := now - set(ids):
            raise ValueError(f"open names settings of {d.calc.id}: {', '.join(ids)}. Not {', '.join(sorted(lost))}")
        now = [s for s in ids if shown.get(s, s in now)]
        name = _words("title", title) if title else old[1]["title"] if old else usual_title(spec, d)
        target = newPage or page
        p = _page(book, target) if target else old[0] if old else book["pages"][-1] if book["pages"] else _page(book, "My first page")
        v = {"id": old[1]["id"] if old else f"v{book['next']}", "title": name, "width": width or (old[1]["width"] if old else "half"), "view": spec, "open": now}
        if old:
            spot = old[0]["views"].index(old[1])
            old[0]["views"].remove(old[1])
            p["views"].insert(spot if p is old[0] else len(p["views"]), v)
        else:
            book["next"] += 1
            p["views"].append(v)
        if place is not None:
            p["views"].remove(v)
            p["views"].insert(max(0, int(place) - 1), v)
        return {"id": v["id"], "page": p["title"], "pageId": p["id"], "stamp": stamp, "said": f"{'Changed on' if old else 'Added to'} {p['title']}."}


# ---------------------------------------------------------------- pages
def mine():
    """The pages people made, one tab each."""
    book = kept()
    if not book["pages"]:
        return {"title": "My pages", "tiles": [{"title": "Nothing here yet", "component": "text", "wide": True, "data": "Make a view under **Create a view**, and it stands here."}]}
    tabs = []
    for p in book["pages"]:
        shared, tiles = {}, []  # one calculation left open at the same place in two views is turned once, for both
        for v in p["views"]:
            spec, d = v["view"], data_of(find(v["view"]["calculation"]), v["view"]["data"])
            at = {s: (spec["calculation"], s, json.dumps(spec["settings"].get(s))) for s in v["open"]}
            for one in at.values():
                shared.setdefault(one, []).append(v)
            tiles.append(tile(spec, d, v["title"], v["width"] == "full", {s: f"{shared[one][0]['id']}_{s}" for s, one in at.items()}))
        panels = {}
        for (_, s, _), using in shared.items():
            panels.setdefault(tuple(v["id"] for v in using), (using, []))[1].append(s)
        tiles = [{"title": "Settings of " + " and ".join(v["title"] for v in using), "component": "settings", "wide": True, "data": _starting(using[0]["view"], these), "options": {},
                  "sets": {f"{using[0]['id']}_{s}": s for s in these}} for using, these in panels.values()] + tiles
        tabs.append({"id": p["id"], "title": p["title"], "tiles": tiles})
    return {"title": "My pages", "note": "Views made on this desk. Press a title for the whole calculation", "tabs": tabs}


def _starting(spec, only=None):
    """The settings of a view, standing where it keeps them."""
    return [r | ({"start": spec["settings"][r["id"]]} if r["id"] in spec["settings"] else {}) for r in settings(spec["calculation"], only)]


def _choice(id, label, options, start, **more):
    return {"id": id, "label": label, "kind": "choice", "start": start, "options": [{"id": k, "label": n} for k, n in options.items()], **more}


SHARED = ("data", "draw", "measure", "against", "order", "top")  # how it is drawn, whichever calculation it is


def _part(which, area, title, *names, **more):
    """A tile whose key says what stands there. `names` are what the page holds and this part needs."""
    return {"title": title, "component": "part", "bare": True, "area": area, "ask": {"arc": BAG, "key": "cpgQuantMake", "args": {"part": which, **{k: f"${k}" for k in names}, **more}}}


def maker():
    """The page to make views on. Whatever is being set stands at the left, and what comes of it stays in sight at the right."""
    side = {"columns": "340px minmax(0, 1fr)", "rows": "minmax(0, 1fr)", "areas": ["set view"]}
    # The view is first, so that it is above what is set where there is no room beside it.
    step = lambda id, title, tile: {"id": id, "title": title, "layout": side, "tiles": [_part("view", "view", "The view", "calculation", *SHARED), tile | {"area": "set"}]}
    return {"title": "Create a view", "note": "The view follows as you set it. Then add it to a page of your own", "full": True, "takes": ["calculation", *SHARED, "saved", "changed", "view"], "tabs": [
        step("new", "Calculation", {"title": "Calculation", "component": "grid", "ask": {"arc": BAG, "key": "cpgQuantFind"}, "sets": {"calculation": "calculation"},
                                    "options": {"columns": [{"id": "name", "label": "Name"}, {"id": "kind", "label": "Topic", "hidden": True}], "toolbar": True}}),
        step("look", "Chart", _part("look", "set", "Chart", "calculation", *SHARED)),
        step("settings", "Settings", _part("settings", "set", "Settings", "calculation")),
        step("add", "Add to a page", _part("add", "set", "Add to a page", "calculation", *SHARED, "saved")),
        {"id": "ask", "title": "Ask for one", "tiles": [
            {"title": "What do you want to see?", "component": "send", "wide": True, "data": {"title": "A view on this desk", "kind": "lasting", "text": "Make views on this desk with cpgQuant. cpgQuantFind finds calculations, cpgQuantViews says what each can show, cpgQuantViewRows gives the rows to check, and cpgQuantViewSave adds one to a page. Then say which page it is on.\n\nWhat I want to see: "}, "options": {"kinds": ["lasting"]}, "sets": {"run": "id"}},
            {"title": "What came of it", "component": "chat", "wide": True, "empty": "Nothing asked yet", "ask": {"arc": "work", "key": "workRuns", "args": {"run": "$run"}}}]},
        {"id": "order", "title": "Change or remove", "layout": {**side, "rows": "minmax(150px, 1fr) minmax(0, 2fr)", "areas": ["list view", "set view"]}, "tiles": [
            {"title": "My views", "area": "list", "component": "grid", "empty": "No views yet", "ask": {"arc": BAG, "key": "cpgQuantViews", "args": {"list": True, "changed": "$changed"}}, "sets": {"view": "id"},
             "options": {"columns": [{"id": "title", "label": "View"}, {"id": "page", "label": "Page"}]}},
            _part("kept", "view", "The view", id="$view", changed="$changed"),
            _part("change", "set", "Its settings", id="$view", changed="$changed")]}]}


def make(part, id=None, changed=None, saved=None, view=None, title=None, note=None, **said):
    """One part of the page."""
    if part == "now":
        return _now(view, title, note, {k[4:]: v for k, v in said.items() if k.startswith("set_")})
    if part in ("kept", "change"):
        return _change(part, id)
    parts = {"view": _view, "look": _look, "settings": _settings, "add": _add}
    if part not in parts:
        raise ValueError(f"part is one of: {', '.join([*parts, 'kept', 'change', 'now'])}")
    return parts[part](*_being_made(said))


def _being_made(said):
    """The view as it stands: (spec, its data, what else there is to show, the usual rows)."""
    # What can be drawn is seen from the usual rows, so that turning a setting does not take a choice away.
    c = settle(said, strict=False, rows=[])[1].calc
    shows = {v.id: v.title for v in c.views if v.component != "text"}
    first = next((id for id in shows if data_of(c, id).plain), next(iter(shows)))  # one that can be drawn in several ways, if there is one
    data = said["data"] if said.get("data") in shows else first
    rows = glance(c.id, data)
    spec, d = settle({**said, "data": data}, strict=False, rows=rows)
    return spec, d, shows, first, rows


def _named(c):
    return lambda s: f"{c.id}_{s}"  # a setting keeps its value while the reader looks at another calculation


def _live(spec, d, title, note, names, id=""):
    """The figures of a calculation and a view of it, both following the settings. Neither waits for the other.

    While a setting is turned the last answer stays until the next is there. The board tells tiles apart by their titles, so each is
    named after all that it draws: what was drawn of something else is then gone at once, and never passes for this.
    """
    follow = lambda title, view, note=None: {"title": " · ".join(str(x) for x in (d.calc.title, id, *(view.get(k) for k in SHARED)) if x), "component": "part", "bare": True, "wide": True, "ask": {"arc": BAG, "key": "cpgQuantMake", "args": {"part": "now", "view": view, "title": title, "note": note, **{f"set_{s}": f"${n}" for s, n in names.items()}}}}
    top = next((v for v in d.calc.views if v.component == "figures" and v.id != d.view.id), None)
    figures = [follow(top.title, {"calculation": spec["calculation"], "data": top.id, "draw": "own", "settings": spec["settings"]})] if top else []
    return {"title": title, "takes": [*names.values()], "tiles": [*figures, follow(title, spec, note)]}


def _view(spec, d, *_):
    n = _named(d.calc)
    return _live(spec, d, d.calc.title, d.calc.question, {s.id: n(s.id) for s in d.calc.settings})


def _now(view, title, note, told):
    """One view with its answer in it, as these settings make it."""
    d = data_of(find(view["calculation"]), view["data"])
    component, options = drawn(view, d)
    return {"title": title, "tiles": [{"title": title, "component": component, "options": options, "wide": True, "empty": "No answer with these settings", "opensPage": f"{BAG}.{d.calc.id}/{CARD}", "data": rows_of(view, told)} | ({"note": note} if note else {})]}


def _look(spec, d, shows, first, rows):
    c = d.calc
    usual, _ = settle({"calculation": c.id, "data": spec["data"], "draw": spec["draw"]}, strict=False, rows=rows)
    look = [_choice("data", "Show", shows, first)]
    look += [_choice("draw", "Drawn as", {w: WAYS[w] for w in d.ways(rows)}, "own")]
    number = {k.id: k.label for k in d.numbers}
    if "measure" in spec and len(number) > 1:
        look.append(_choice("measure", "Ordered by" if spec["draw"] == "grid" else "Number", number, usual["measure"]))
    if "against" in spec and len(number) > 2:
        left = {k: x for k, x in number.items() if k != spec["measure"]}
        look.append(_choice("against", "Against", left, usual["against"] if usual["against"] in left else next(iter(left))))
    if "order" in spec:
        look += [_choice("order", "Order", ORDERS, usual["order"]), {"id": "top", "label": "Rows at most", "kind": "number", "min": 1, "max": 200 if spec["draw"] == "grid" else 50, "step": 1, "start": usual["top"]}]
    return {"title": "Chart", "tiles": [{"title": "Chart", "component": "settings", "wide": True, "data": look, "options": {}, "sets": {r["id"]: r["id"] for r in look}}]}


def _settings(spec, d, *_):
    c, n = d.calc, _named(d.calc)
    if not c.settings:
        return {"title": "Settings", "tiles": [{"title": "Settings", "component": "text", "wide": True, "data": "This calculation has none."}]}
    options = {"presets": [{"label": k[:1].upper() + k[1:], "values": v} for k, v in c.setups.items()]} if c.setups else {}
    return {"title": "Settings", "tiles": [{"title": "Settings", "component": "settings", "wide": True, "data": settings(c.id), "options": options, "sets": {n(s.id): s.id for s in c.settings}}]}


def _stacked(title, tiles, **more):
    """Tiles one under another. A button has a row of its own height, as the kit gives one that is not enough for it."""
    at = [f"t{i}" for i in range(len(tiles))]
    return {"title": title, **more, "layout": {"columns": "minmax(0, 1fr)", "rows": " ".join("30px" if t["component"] == "press" else "auto" for t in tiles), "areas": at}, "tiles": [t | {"area": a} for t, a in zip(tiles, at)]}


def _left_open(c, n, on=()):
    """Which settings a reader of the page can still turn."""
    return [{"title": "Settings to leave open", "note": "Can still be turned on the page", "component": "settings", "wide": True, "data": [{"id": s.id, "label": s.label, "kind": "switch", "start": s.id in on} for s in c.settings], "options": {}, "sets": {n(f"open_{s.id}"): s.id for s in c.settings}}] if c.settings else []


def _add(spec, d, *_):
    c, n = d.calc, _named(d.calc)
    ids = [s.id for s in c.settings]
    pages = {p["id"]: p["title"] for p in kept()["pages"]}
    where = [{"id": "title", "label": "Title", "kind": "text", "hint": usual_title(spec, d)}, _choice("width", "Width", WIDTHS, "half")]
    where += [_choice("page", "Page", pages, list(pages)[-1])] if pages else []
    where += [{"id": "newPage", "label": "Or a new page" if pages else "Page", "kind": "text", "hint": "Its name" if pages else "My first page"}]
    at = {"title": n("title"), "width": "width", "page": "page", "newPage": "newPage"}
    return _stacked("Add to a page", takes=[n(s) for s in ids], tiles=[
        {"title": "Where it goes", "component": "settings", "wide": True, "data": where, "options": {}, "sets": {at[r["id"]]: r["id"] for r in where}},
        {"title": "Add it", "component": "press", "bare": True, "wide": True, "options": {"label": "Add to the page", "after": "Open my pages"}, "opensPage": f"{BAG}/cpgQuantMine", "sets": {"saved": "stamp", "page": "pageId", at["title"]: "none", "newPage": "none"},  # the next one goes to the same page, under a title of its own
         "ask": {"arc": BAG, "key": "cpgQuantViewSave", "args": {"view": spec, **{r["id"]: f"${at[r['id']]}" for r in where}, **{f"set_{s}": f"${n(s)}" for s in ids}, **{f"open_{s}": f"${n(f'open_{s}')}" for s in ids}}}},
        *_left_open(c, n)])


def _change(part, id):
    """A view that is kept: as it is drawn now, or what can be changed about it."""
    book = kept()
    try:
        p, v = _at(book, id)
    except ValueError:
        return {"title": "The view", "tiles": [{"title": "The view" if part == "kept" else "Its settings", "component": "text", "wide": True, "data": "Press a view to change it."}]}
    spec, d = v["view"], data_of(find(v["view"]["calculation"]), v["view"]["data"])
    ids, n = [s.id for s in d.calc.settings], lambda s: f"{id}_{s}"
    if part == "kept":
        return _live(spec, d, v["title"], None, {s: n(s) for s in ids}, id)
    where = [{"id": "title", "label": "Title", "kind": "text", "start": v["title"]}, _choice("width", "Width", WIDTHS, v["width"]), _choice("page", "Page", {q["id"]: q["title"] for q in book["pages"]}, p["id"])]
    if len(p["views"]) > 1:
        where.append({"id": "place", "label": "Place on the page", "kind": "number", "min": 1, "max": len(p["views"]), "step": 1, "start": p["views"].index(v) + 1})
    save_it = {"id": id, **{r["id"]: f"${n('at_' + r['id'])}" for r in where}, **{f"set_{s}": f"${n(s)}" for s in ids}, **{f"open_{s}": f"${n(f'open_{s}')}" for s in ids}}
    press = lambda title, label, args, **o: {"title": title, "component": "press", "bare": True, "options": {"label": label, **o}, "sets": {"changed": "stamp"}, "ask": {"arc": BAG, "key": "cpgQuantViewSave", "args": args}}
    return _stacked(v["title"], [
        press("Keep the changes", "Keep the changes", save_it), press("Remove it", "Remove this view", {"id": id, "remove": True}, risky=True),
        *([{"title": "Settings", "component": "settings", "wide": True, "data": _starting(spec), "options": {}, "sets": {n(s): s for s in ids}}] if ids else []),
        {"title": "Where it stands", "component": "settings", "wide": True, "data": where, "options": {}, "sets": {n("at_" + r["id"]): r["id"] for r in where}},
        *_left_open(d.calc, n, v["open"])])


# ---------------------------------------------------------------- for an agent
def views(calculation=None, list=False, changed=None):
    """What is on the pages, or what one calculation offers a view."""
    if list:
        return [{"id": v["id"], "title": v["title"], "page": p["title"]} for p in kept()["pages"] for v in p["views"]]
    if calculation is None:
        return kept()["pages"]
    c = find(str(calculation).removeprefix(f"{BAG}."))
    out = []
    for v in c.views:
        if v.component == "text":
            continue
        d, rows = Data(c, v), draw(c.id, v.id)
        out.append({"data": v.id, "title": v.title, "usual": v.component, "draw": d.ways(rows), "measures": {k.id: k.label for k in d.numbers} if d.plain else {}, "rows": len(rows)})
    return {"calculation": c.id, "question": c.question, "shows": out, "settings": [{k: r[k] for k in ("id", "label", "kind", "start", "min", "max", "options", "help") if k in r and not (k == "options" and len(r[k]) > 30)} for r in settings(c.id)],
            "example": {"view": {"calculation": c.id, "data": out[0]["data"], "draw": "own", "settings": {}}, "title": c.title, "page": "Name of a page", "width": "half", "open": []}}
