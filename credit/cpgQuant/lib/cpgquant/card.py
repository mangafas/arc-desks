"""What a bag, a page and a person's screen take from a declaration: settings, drawn rows, cards, words and a list to search.

Every tile of a card asks for itself, in a process of its own. An answer is therefore kept for a while, by everything it was made
from: the code, the data, the calculation and its settings. The same ask gives the same digits whether it was kept or not.
"""
import fcntl
import hashlib
import json
import os
import re
import stat
import tempfile
import time
from pathlib import Path

from .calc import BASIS, CALCS, CLOCK, TOPICS, _plain, find, options, read, run, said
from .data import Data, database, fingerprint
from .market import store
from .measures import _code

BAG, CARD, KEPT, KEEP_FOR = "cpgQuant", "cpgQuantCard", 400, 7 * 86400
TOLD = ("notes", "limits")  # texts every calculation has
KIT = ("grid", "chart", "heatmap", "figures", "text")


def own(arc):
    """The calculation an arc stands for: cpgQuant.merton is merton."""
    return arc.split(".", 1)[1] if "." in arc else arc


# ---------------------------------------------------------------- answers, kept
def _shelf():
    """A folder only this user can read, or None: then nothing is kept."""
    at = Path(tempfile.gettempdir()) / f"cpgquant-{os.getuid()}"
    try:
        at.mkdir(mode=0o700, exist_ok=True)
        s = at.lstat()
        return at if stat.S_ISDIR(s.st_mode) and s.st_uid == os.getuid() and not s.st_mode & 0o077 else None
    except OSError:
        return None


def answer(id, setup=None, **args):
    """`run`, but tiles that ask the same thing at once wait for one of them to work it out."""
    return _once(_name(id, setup, args), lambda: run(id, setup, **args))


def _name(id, setup, args, *more):
    """What an answer is kept under: everything it was made from."""
    c = find(id)
    ctx, values = read(c, args, setup)
    data = [fingerprint(store()), *([fingerprint(database())] if c.basis == "bank" or _has_bag() else [])]
    return hashlib.sha256(json.dumps([id, _code(), data, ctx.day, values, *more], sort_keys=True).encode()).hexdigest()


def _once(name, make):
    shelf = _shelf()
    if not shelf:
        return json.loads(json.dumps(make()))
    at = shelf / f"{name}.json"
    with open(shelf / f"{name}.lock", "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if at.is_file():
            return json.loads(at.read_text())
        out = make()
        part = shelf / f"{name}.part"
        part.write_text(json.dumps(out))
        part.replace(at)
    _tidy(shelf)
    return json.loads(json.dumps(out))


def _has_bag():
    try:
        return bool(database())
    except (FileNotFoundError, ValueError):
        return False


def _tidy(shelf):
    try:
        files = sorted(shelf.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True)
        for p in [p for i, p in enumerate(files) if i >= 2 * KEPT or p.stat().st_mtime < time.time() - KEEP_FOR]:
            p.unlink(missing_ok=True)
    except OSError:
        pass  # another process is tidying too


# ---------------------------------------------------------------- what a settings panel shows
def settings(id, only=None):
    """One row per setting, as the kit's `settings` component takes them. `only` names some of them."""
    c, out = find(id), []
    ctx = read(c, {})[0] if any(isinstance(s.options, str) for s in c.settings) else None
    if only is not None and set(only) - {s.id for s in c.settings}:
        raise ValueError(f"settings of {id}: {', '.join(s.id for s in c.settings) or 'none'}")
    for s in c.settings:
        if only is not None and s.id not in only:
            continue
        row = {"id": s.id, "label": s.label, "kind": s.kind}
        if s.start is not None:
            row["start"] = s.start
        elif s.kind != "choice":
            row["hint"] = "newest" if s.kind == "date" else "usual"
        if s.kind == "number":
            row |= {"min": s.min, "max": s.max, "step": s.step, "scale": s.scale, "digits": s.digits} | ({"unit": s.unit} if s.unit else {})
        if s.kind == "date":
            row |= dict(zip(("from", "to"), Data().span() if c.basis == "bank" else _span()))
        if s.kind == "choice":
            row["options"] = [{"id": v, "label": label} for v, label in options(s, ctx)]
        out.append(row | ({"help": s.help} if s.help else {}))
    return out


def _span():
    from .market import Market, _after
    m = Market()
    return m.days[1], _after(m.days[-1])


# ---------------------------------------------------------------- what is drawn
def draw(id, view="figures", setup=None, **args):
    """The rows one view draws, in the units a person reads. `notes` is the text beside the numbers, and `limits` the end of it."""
    c = find(id)
    if view not in (*TOLD, *(v.id for v in c.views)):
        raise ValueError(f"views of {id}: {', '.join([*(v.id for v in c.views), *TOLD])}")
    read(c, args, setup)  # a setting that cannot be is refused. What follows can only lack an answer
    try:
        got = answer(id, setup, **args)
    except ValueError as e:
        if not _ours(e):
            raise
        return f"**No answer with these settings.** {str(e)[:1].upper()}{str(e)[1:]}." if view in TOLD or _of(c, view).component == "text" else []
    return notes(got, view == "notes") if view in TOLD else next(v for v in c.views if v.id == view).draw(got["result"])


def _of(c, view):
    return next(v for v in c.views if v.id == view)


class _Read(dict):
    """The parts of an answer, each as `answer` would give it."""

    def __init__(self, parts):
        super().__init__(dict.fromkeys(parts))
        self.parts, self.got = parts, {}

    def __getitem__(self, k):
        if k not in self.got:
            self.got[k] = json.loads(json.dumps(_plain(self.parts[k])))
        return self.got[k]

    def get(self, k, other=None):
        return self[k] if k in self else other

    def items(self):
        return [(k, self[k]) for k in self]

    def values(self):
        return [self[k] for k in self]


def glance(id, view, **args):
    """What `draw` gives, working out only what this view shows. For a person who is turning settings."""
    c, shelf = find(id), _shelf()
    ctx, values = read(c, args)
    if shelf and (shelf / f"{_name(id, None, args)}.json").is_file():
        return draw(id, view, **args)

    def make():
        got = c.run(ctx, **{k: v for k, v in values.items() if k not in CLOCK})
        return next(v for v in c.views if v.id == view).draw(_Read(got))
    try:
        return _once(_name(id, None, args, "view", view), make)
    except ValueError as e:
        if not _ours(e):
            raise
        return []


def _ours(e):
    """Whether the library itself said this, as when a company does not report a number, and not a fault inside another package."""
    t = e.__traceback__
    while t.tb_next:
        t = t.tb_next
    return Path(t.tb_frame.f_code.co_filename).resolve().is_relative_to(Path(__file__).resolve().parent)


def notes(got, method=True):
    """When the numbers are from, how they were made and when not to trust them, for this very answer. Without the method, what was found on the way stays."""
    c, when = find(got["measure"]), got.get("asOf")
    lines = [f"Uses {got['basis']}." + (f" Shows what was known on the morning of {said(when['day'])}, from records up to the evening of {said(when['recordsOfEvening'])}." if when else "")]
    if method:
        lines += ["", "**Method**", "", *(f"- {t}" for t in got["assumptions"])]
    wrong = [*c.wrong, *(() if method else got["assumptions"][len(c.how):])]
    if wrong:
        lines += [*(["", "**Limits**"] if method else []), "", *(f"- {t}" for t in wrong)]
    if c.pages:
        lines += ["", f"Bohn and Stein, *Active Credit Portfolio Management in Practice*, {_pages(c.pages)}."]
    return "\n".join(lines)


def _pages(p):
    return ("pages " if re.search(r"[-,]", str(p)) else "page ") + str(p)


# ---------------------------------------------------------------- tiles and cards
def tile(c, v, args):
    """One view as a tile of a page. `args` are fixed values, or "$name" for what the reader sets."""
    out = {"title": v.title, "component": v.component, "ask": {"arc": f"{BAG}.{c.id}", "key": "cpgQuantDraw", "args": {"view": v.id, **args}}, "options": v.options}
    out |= {k: x for k, x in {"note": v.note, "empty": v.empty or ("Not known for this company" if c.setting("company") else "No answer with these settings"), "size": v.size, "wide": v.wide or None}.items() if x}
    if v.firm:
        out |= {"sets": {"company": v.firm}, "opensPage": f"{BAG}/cpgQuantCompany"}
    return out


def card(id):
    """The calculation as a page: its settings, what it draws, and how far to trust it."""
    c = find(id)
    told = {s.id: f"${s.id}" for s in c.settings}
    top = [{"title": "Settings", "component": "settings", "wide": True, "ask": {"arc": f"{BAG}.{id}", "key": "cpgQuantSettings"},
            "options": {"presets": [{"label": k[:1].upper() + k[1:], "values": v} for k, v in c.setups.items()]} if c.setups else {}, "sets": {s.id: s.id for s in c.settings}}] if c.settings else []
    told_above = any(v.component == "text" and v.card for v in c.views)  # its own words give the method already
    end = {"title": "Limits" if told_above else "Method and limits", "component": "text", "wide": True, "ask": {"arc": f"{BAG}.{id}", "key": "cpgQuantDraw", "args": {"view": "limits" if told_above else "notes", **told}}, "options": {}}
    return {"title": c.title, "note": c.question, "tiles": [*top, *(tile(c, v, told) for v in c.views if v.card), end]}


def tiles(id, view=None, setup=None, **args):
    """Tiles for a page of your own, with these settings fixed."""
    c = find(id)
    read(c, args, setup)
    chosen = [v for v in c.views if view in (None, v.id)]
    if not chosen:
        raise ValueError(f"views of {id}: {', '.join(v.id for v in c.views)}")
    fixed = {**({"setup": setup} if setup else {}), **args}
    return [_named(c, v, tile(c, v, fixed)) for v in chosen]


def _named(c, v, t):
    """Away from its card a tile says which calculation it is from."""
    return t | ({"title": c.title} if v.component == "figures" else {} if v.note else {"note": c.title})


def _take(id, view, *told, **more):
    """One view for a page of many. `told` are the settings it takes from that page."""
    c = find(id)
    v = next(v for v in c.views if v.id == view)
    return _named(c, v, tile(c, v, {s: f"${s}" for s in told})) | more


def desk():
    """A page put together from many calculations: the market and the loan book."""
    t = _take
    return {"title": "Credit desk", "note": "Companies, prices and accounts are real and the newest there are. The loan book is invented. Press a company to open its page", "tabs": [
        {"id": "market", "title": "Market", "tiles": [t("creditSpread", "indexes"), t("creditSpread", "slope"), t("creditSpread", "curve"), t("riskFreeCurve", "line"), t("relativeValue", "dots"), t("creditSpread", "grid", size="high")]},
        {"id": "book", "title": "Loan book", "tiles": [t("economicCapital", "figures"), t("economicCapital", "curve"), t("economicCapital", "sensitivity"), t("economicCapital", "grid", size="high"), t("markToMarket", "figures"), t("cs01", "figures"), t("concentration", "limits"), t("riskAdjustedReturn", "dots")]}]}


def company():
    """Everything about one company on one page. Every table that names a company leads here."""
    t = lambda id, view, **more: _take(id, view, "company", **more)
    pick = {"title": "Company", "component": "settings", "wide": True, "ask": {"arc": f"{BAG}.creditSpread", "key": "cpgQuantSettings", "args": {"only": ["company"]}}, "options": {}, "sets": {"company": "company"}}
    return {"title": "One company", "note": "Real prices and accounts, the newest there are", "takes": ["company"], "tiles": [
        pick, t("creditSpread", "figures"), t("creditSpread", "line", wide=True), t("creditSpread", "methods"), t("creditSpread", "decomposition"), t("probabilityOfDefault", "figures"), t("probabilityOfDefault", "methods"), t("distanceToDefault", "line"), t("creditRating", "line", note="The free history ends in December 2024"), t("downgradeProbability", "drivers"), t("financialRatios", "flows"), t("financialRatios", "statement")]}


# ---------------------------------------------------------------- finding one
def search(words=None, topic=None):
    """Calculations whose name, question or method holds every word. The best match first."""
    if topic and topic not in TOPICS:
        raise ValueError(f"topics: {', '.join(TOPICS)}")
    asked = [w for w in re.findall(r"\w+", (words or "").lower()) if w not in ("a", "an", "the", "of", "is", "are", "what", "how", "do", "does", "we", "to", "in", "and", "for", "our")]
    found = []
    for i, c in enumerate(CALCS.values()):
        if topic and c.topic != topic:
            continue
        parts = [(8, f"{c.id} {re.sub(r'([A-Z])', r' \1', c.id)} {c.title}"), (4, c.question), (2, " ".join([TOPICS[c.topic], *(s.label for s in c.settings), *(v.title for v in c.views), *c.uses])), (1, " ".join([*c.how, *c.wrong]))]
        score = [max((n for n, text in parts if (w[:-1] if len(w) > 4 and w.endswith("s") else w) in text.lower()), default=0) for w in asked]
        if all(score):
            found.append((-sum(score), i, c))
    if asked and not found and len(asked) > 1:  # nothing holds every word: take those that hold most
        for w in asked:
            for r in search(w, topic):
                found.append((-1, list(CALCS).index(r["calculation"]), CALCS[r["calculation"]]))
        tally = {}
        for _, i, c in found:
            tally[i] = tally.get(i, 0) + 1
        found = [(-n, i, list(CALCS.values())[i]) for i, n in tally.items()]
    return [{"id": f"{BAG}.{c.id}", "calculation": c.id, "name": c.title, "question": c.question, "kind": TOPICS[c.topic], "basis": {"market": "Real", "bank": "Invented bank"}[c.basis], "page": f"{BAG}.{c.id}/{CARD}"}
            for _, _, c in sorted(found, key=lambda f: f[:2])]


def _picture(c):
    """The view that stands for a calculation: what it draws first, else its table, else its numbers."""
    return min(c.views, key=lambda v: {"text": 3, "figures": 2, "grid": 1}.get(v.component, 0))


def _hung(c, v, title, note, **more):
    """A view on a wall of many: small, with the usual settings. Its title, or a press, opens its calculation."""
    t = tile(c, v, {})
    o = {k: x for k, x in v.options.items() if k not in ("toolbar", "groups")}
    if v.component == "grid":  # what fits: the name, two measures, and what it is sorted by
        by = o.get("view", {}).get("sort", {}).get("column")
        o["columns"] = [x for i, x in enumerate(c for c in o["columns"] if c["id"] != "sector") if i < 3 or x["id"] == by]
    return {k: x for k, x in t.items() if k not in ("wide", "sets")} | {"title": title, "note": note, "size": "short", "options": o, "opensPage": f"{BAG}.{c.id}/{CARD}"} | more


def catalogue():
    """Every calculation on one page, by topic, each drawn."""
    return {"title": "Calculations", "note": f"{len(CALCS)} calculations with their usual settings. Press a title to open its settings and everything else it shows", "tabs": [
        {"id": t, "title": name, "tiles": [_hung(c, _picture(c), c.title, c.question) for c in CALCS.values() if c.topic == t]}
        for t, name in TOPICS.items() if any(c.topic == t for c in CALCS.values())]}


# Each way of drawing, by name, on the rows of a real view. Those with options of their own are drawn only here.
VISUALS = (
    ("Line", "concentration", "cumulative", {}), ("Line over dates", "distanceToDefault", "line", {}), ("Several lines", "creditSpread", "curve", {}),
    ("Lines, some picked out", "accuracyRatio", "roc", {}), ("Lines with a level marked", "hedgeRatio", "line", {}), ("Line over named steps", "economicCapital", "curve", {}),
    ("Bars, longest first", "economicCapital", "sectors", {}), ("Bars either side of zero", "economicCapital", "sensitivity", {}), ("Bars against a limit", "concentration", "limits", {}),
    ("Upright bars", "cdsLiquidity", "months", {}), ("Bars side by side", "financialRatios", "flows", {}), ("Heatmap", "transitionMatrix", "heat", {}),
    ("Dots with names", "cdsBondBasis", "dots", {}), ("Dots in groups", "relativeValue", "dots", {}), ("Dots with a size", "riskAdjustedReturn", "dots", {}),
    ("Heatmap either side of zero", "assetCorrelation", "sectors", {}), ("Table", "creditSpread", "grid", {}), ("Numbers", "economicCapital", "figures", {}),
    ("Treemap", "economicCapital", "grid", {"component": "treemap", "options": {"name": "name", "group": "sector", "size": {"id": "loss", "label": "Net LGD × EAD", "kind": "number", "unit": "$m"}}}),
    ("Distribution", "distanceToDefault", "grid", {"component": "distribution", "options": {"value": {"id": "dd", "label": "Distance to default", "kind": "number", "digits": 1}, "each": "company"}}),
    ("Stacked bars", "assetCorrelation", "variance", {"component": "stack", "options": {"at": "series", "part": "factor", "value": {"id": "share", "label": "Share of variance", "kind": "number", "unit": "%"}, "across": "Company"}}),
    ("Small charts, one each", "creditSpread", "curve", {"component": "multiples", "options": {"series": "rating", "value": {"id": "spread", "label": "Spread", "kind": "number", "unit": "bp"}}}),
    ("Waterfall", "riskAdjustedReturn", "steps", {}), ("Slope", "creditSpread", "slope", {}), ("Ranges", "downgradeProbability", "ranges", {}), ("Flow", "expectedLoss", "flow", {}),
)


def visuals():
    """Every way of drawing on one page, each on a real answer."""
    hung = []
    for name, id, view, other in VISUALS:
        c = find(id)
        hung.append(_hung(c, next(v for v in c.views if v.id == view), name, c.title, **other))
    return {"title": "Visual types", "note": f"{len(VISUALS)} ways to draw an answer. Under each name is the calculation it shows. Press a title to open that", "tiles": hung}


# ---------------------------------------------------------------- words
def page(id):
    """The calculation in words, from its declaration, so the page cannot differ from what runs."""
    c = find(id)
    lines = [f"# {c.title}", "", f"**{c.question}**", "", f"Uses {BASIS[c.basis]}.", ""]
    if c.settings:
        lines += ["## Settings", "", "| Name | Meaning | Usual | May be |", "|---|---|---|---|"]
        for s in c.settings:
            may = {"number": lambda: f"{s.min:g} to {s.max:g}", "switch": lambda: "true or false", "date": lambda: "a day such as 2025-11-14", "choice": lambda: "a company by code, ticker or name" if s.options == "companies" else ", ".join(f"`{v}`" for v, _ in s.options)}[s.kind]()
            usual = "none" if s.start is None else json.dumps(s.start).strip('"')
            lines.append(f"| `{s.id}` | {s.label}{'. ' + s.help if s.help else ''} | {usual} | {may} |")
        lines.append("")
    if c.setups:
        lines += ["Named setups, given as `setup`: " + ". ".join(f"`{k}` is {json.dumps(v)}" for k, v in c.setups.items()) + ".", ""]
    if c.metric:
        lines += _defined(c.metric)
    lines += ["## Method", "", *(f"- {t}" for t in c.how), "", *(["## Limits", "", *(f"- {t}" for t in c.wrong), ""] if c.wrong else [])]
    lines += ["## What it draws", "", *(f"- `{v.id}`: {v.title}, as {v.component}" for v in c.views), ""]
    lines += ["Shares, chances and rates are fractions in `cpgQuantRun` and percent in `cpgQuantDraw`. Spreads are in basis points, money in millions.", ""]
    if c.uses or c.pages:
        lines += ["## Where it comes from", "", *([f"Bohn and Stein, {_pages(c.pages)}."] if c.pages else []), *([f"Uses {', '.join(f'`{u}`' for u in c.uses)}."] if c.uses else [])]
    return "\n".join(lines).rstrip() + "\n"


def _defined(m):
    """What a definition says besides its method and limits: a table of methods, the measures, and what is left out."""
    lines, name = [], {x["id"]: x["name"] for x in m.get("measures", ())}
    if ways := m.get("methods"):
        native = any("measure" in x for x in ways)
        lines += ["## Methods", "", f"| `method` | Name |{' Native measure |' if native else ''} How | When | Pages |", f"|---|---|{'---|' if native else ''}---|---|---|"]
        lines += [f"| `{x['id']}` | {x['name']} |{f' {name[x['measure']]} |' if native else ''} {x['how']} | {x.get('when', '')} | {'-'.join(map(str, x['pages'])) if 'pages' in x else ''} |" for x in ways] + [""]
    if name:
        lines += ["## Measures", "", *(f"- `{x['id']}`: {x['name']}. {x['for']}" for x in m["measures"]), ""]
    if m.get("leftOut"):
        lines += ["## Left out", "", *(f"- {x['what']}: {x['why']}" for x in m["leftOut"]), ""]
    return lines


def example(id, rows=5):
    """The usual ask and its answer, with long lists cut."""
    got = answer(id)

    def cut(v):
        if isinstance(v, list):
            return [cut(x) for x in v[:rows]] + ([f"and {len(v) - rows} more"] if len(v) > rows else [])
        if isinstance(v, dict):
            return {k: cut(x) for k, x in list(v.items())[:40]}
        return v
    return {"ask": {"arc": f"{BAG}.{id}", "key": "cpgQuantRun", "args": {}}, "answer": got | {"result": cut(got["result"])}}


# ---------------------------------------------------------------- the data itself
def query(sql=None, limit=200):
    """Read the market store with one SELECT. Without it: the tables and what is in them."""
    import sqlite3
    db = sqlite3.connect(f"{store().resolve().as_uri()}?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    if not sql:
        tables = [r[0] for r in db.execute("select name from sqlite_master where type = 'table' order by name")]
        return {"tables": [{"table": t, "rows": db.execute(f'select count(*) from "{t}"').fetchone()[0], "columns": [r[1] for r in db.execute(f'pragma table_info("{t}")')]} for t in tables],
                "coverage": [dict(r) for r in db.execute("select * from coverage")]}
    if not isinstance(limit, int) or not 1 <= limit <= 5000:
        raise ValueError("limit is a whole number from 1 to 5000")
    allowed = {sqlite3.SQLITE_SELECT, sqlite3.SQLITE_READ, sqlite3.SQLITE_FUNCTION, sqlite3.SQLITE_RECURSIVE}
    db.set_authorizer(lambda action, *_: sqlite3.SQLITE_OK if action in allowed else sqlite3.SQLITE_DENY)
    stop = time.time() + 20
    db.set_progress_handler(lambda: time.time() > stop, 100_000)
    try:
        got = [dict(r) for r in db.execute(sql).fetchmany(limit + 1)]
    except (sqlite3.Error, sqlite3.Warning) as e:
        raise ValueError(f"{e}. Only one SELECT is read. Ask without sql for the tables") from None
    return {"rows": got[:limit], "more": len(got) > limit}
