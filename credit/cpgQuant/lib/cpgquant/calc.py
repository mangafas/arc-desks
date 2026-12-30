"""How a calculation is declared: its question, its settings and when not to trust it. How it is drawn is said apart, in cards/.

One declaration gives the function in Python, the arc an agent asks and the settings a person turns.
Shares, chances and rates are fractions in code and shown in percent. Spreads are in basis points and money in millions everywhere.
"""
import datetime
import hashlib
import inspect
import json
import math
from dataclasses import dataclass, field, replace
from functools import cached_property, lru_cache

from .data import HERE, fingerprint
from .market import Market
from .measures import Book, _code

TOPICS = {
    "market": "Market", "credit": "Default risk and ratings", "loss": "Loss and capital",
    "desk": "Pricing and hedging",
}
BASIS = {"market": "real prices and accounts", "bank": "the invented loan book, with real companies and prices"}


# ---------------------------------------------------------------- settings
@dataclass(frozen=True)
class Setting:
    id: str
    label: str
    kind: str  # number, choice, date or switch
    start: object = None
    min: float | None = None
    max: float | None = None
    step: float | None = None
    scale: float = 1  # what a person sees is this many times the value
    unit: str | None = None
    digits: int | None = None
    options: tuple | str = ()  # (value, label) pairs, or the name of a list the data gives
    help: str | None = None

    def but(self, **changes):
        return replace(self, **changes)

    def read(self, value, ctx):
        """The value to use, or a refusal that says what would do."""
        if value is None or value == "":
            return self.start
        if self.kind == "number":
            if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
                raise ValueError(f"{self.id} must be a number")
            if not self.min - 1e-9 <= value <= self.max + 1e-9:
                raise ValueError(f"{self.id} must be from {self.min:g} to {self.max:g}")
            return value
        if self.kind == "switch":
            if not isinstance(value, bool):
                raise ValueError(f"{self.id} is true or false")
            return value
        if self.kind == "date":
            try:
                return datetime.date.fromisoformat(value).isoformat()
            except (TypeError, ValueError):
                raise ValueError(f"{self.id} must be a date such as 2026-06-30") from None
        if self.options == "companies":
            return ctx.market.company(value)["company"]
        known = [v for v, _ in options(self, ctx)]
        if value not in known:
            raise ValueError(f"{self.id} is one of: {', '.join(map(str, known[:40]))}")
        return value


def Pct(id, label, start, low, high, step=0.01, help=None, digits=None):
    return Setting(id, label, "number", start, low, high, step, 100, "%", (0 if step >= 0.01 else 1 if step >= 0.001 else 2) if digits is None else digits, help=help)


def Num(id, label, start, low, high, step=1, unit=None, help=None, digits=None):
    return Setting(id, label, "number", start, low, high, step, 1, unit, (0 if step >= 1 else 1 if step >= 0.1 else 2) if digits is None else digits, help=help)


def Choice(id, label, start, options, help=None):
    return Setting(id, label, "choice", start, options=tuple((o, o) if isinstance(o, str) else o for o in options) if not isinstance(options, str) else options, help=help)


def Switch(id, label, start=False, help=None):
    return Setting(id, label, "switch", start, help=help)


# One start for every calculation: a page of several would otherwise show two companies. Delta has shares, accounts, ratings and bonds.
COMPANY = Setting("company", "Company", "choice", "DAL", options="companies")
DAY = Setting("day", "As of", "date", help="What was known before this day began. Empty is the newest")
BANK_DAY = DAY.but(help="What the invented bank had in hand before this day began. Its records run from July 2025 to December 2026. Empty is the newest")
RECOVERY = Pct("recovery", "Recovery rate", 0.4, 0, 0.9, help="The usual guess behind swap prices is 40%")
LGD = Pct("lgd", "Lost when a loan defaults", 0.6, 0.05, 1)
CCF = Pct("ccf", "Unused credit drawn before a default", 0.4, 0, 1)
YEARS_BACK = Num("days", "Trading days back", 252, 20, 570, 1, help="252 is about a year")


def said(iso):
    """2025-11-14 as 14 November 2025."""
    y, m, d = iso.split("-")
    return f"{int(d)} {'January February March April May June July August September October November December'.split()[int(m) - 1]} {y}"


def _clean(v):
    if isinstance(v, float) and not math.isfinite(v):
        return None
    return v


# ---------------------------------------------------------------- the calculations
CLOCK = ("day", "when")  # the context has these, so a function does not take them
CALCS: dict = {}
METRICS = HERE.parent / "metrics"
# Built before definitions came first. An entry leaves this list when its metric is defined, and none joins it.
WAITING = set(json.loads((METRICS / "waiting.json").read_text())["entries"])


@dataclass(frozen=True)
class Calc:
    id: str
    title: str
    question: str
    topic: str
    basis: str
    run: object
    settings: tuple
    how: tuple
    wrong: tuple
    uses: tuple
    pages: str | None
    setups: dict
    ideas: tuple
    metric: dict | None = None  # its definition, from metrics/

    @property
    def views(self):
        """What its card draws. The cards are read only when one is asked for."""
        from .drawing import views_of
        return views_of(self.id)

    def setting(self, id):
        return next((s for s in self.settings if s.id == id), None)


def calc(id, title, *, topic, basis="market", question, settings=(), how=(), wrong=(), uses=(), pages=None, setups=None, ideas=(), metric=None):
    """Declare a calculation. The function takes the context and the settings by name, and returns a dict."""
    if topic not in TOPICS or basis not in BASIS:
        raise ValueError(f"{id}: unknown topic or basis")
    if metric is None and id not in WAITING:
        raise ValueError(f"{id}: define the metric in metrics/{id}.json first, then declare it with defined(). A method, scope, period or chart of a metric we have is a setting or a view of it")

    def keep(run):
        if id in CALCS:
            raise ValueError(f"{id} is declared twice")
        takes = list(inspect.signature(run).parameters)[1:]
        if takes != [s.id for s in settings if s.id not in CLOCK]:
            raise ValueError(f"{id}: the function takes {takes}, the settings are {[s.id for s in settings]}")
        text = lambda v: (v,) if isinstance(v, str) else tuple(v)
        CALCS[id] = Calc(id, title, question, topic, basis, run, tuple(settings), text(how), text(wrong), text(uses), pages, setups or {}, text(ideas), metric)
        return run
    return keep


def definition(id):
    """A metric as metrics/ defines it: its name, measures, methods, limits, and where in the book each comes from."""
    return json.loads((METRICS / f"{id}.json").read_text())


def parts(metric):
    """Every part of a definition that names where it comes from."""
    if isinstance(metric, dict):
        return [metric] * ("ideas" in metric or "term" in metric) + [p for v in metric.values() for p in parts(v)]
    return [p for v in metric for p in parts(v)] if isinstance(metric, list) else []


def defined(id, *, topic, basis="market", settings=(), setups=None):
    """Declare the calculation of a defined metric. Every name and sentence comes from the definition."""
    m = definition(id)
    of = lambda k: tuple(dict.fromkeys(x for p in parts(m) for x in p.get(k, ())))
    spans = sorted({tuple(p["pages"]) for p in parts(m) if "pages" in p})
    return calc(id, m["name"], topic=topic, basis=basis, question=m["question"], settings=settings, setups=setups, metric=m,
                how=(m["definition"], *(v["how"] for v in m.values() if isinstance(v, dict) and "how" in v)), wrong=m["limits"], uses=of("uses"), pages=", ".join(f"{a}-{b}" for a, b in spans), ideas=of("ideas"))


def choice(metric, part, id, label, help=None):
    """A setting that offers the methods or measures of a definition, the first one to start with."""
    return Choice(id, label, metric[part][0]["id"], [(x["id"], x["name"]) for x in metric[part]], help=help)


class Context:
    """What a calculation may look at: the market and the bank's book as they stood on one morning."""

    def __init__(self, day=None, when="morning", bank=False):
        self.asked, self.when, self._bank = day, when, bank
        self.said = []  # assumptions that depend on what was found

    @cached_property
    def market(self):
        if self._bank:
            return Market(_next(self.book.evening))
        return Market(self.asked)

    @cached_property
    def book(self):
        return Book(self.asked, self.when)

    @cached_property
    def records(self):
        """cpgData's public tables: bond prices seen in funds, and agency ratings."""
        from .data import Data
        return Data()

    @property
    def day(self):
        return self.asked or self.market.day

    def say(self, text):
        if text not in self.said:
            self.said.append(text)


def _next(evening):
    from .data import _next_weekday
    return _next_weekday(evening)


def options(setting, ctx):
    """[(value, label)] of a choice."""
    if setting.options == "companies":
        return [(c["company"], c["name"]) for c in ctx.market.companies.values()]
    if setting.options == "loans":
        return ctx.book.loan_names
    return list(setting.options)


def find(id):
    if id not in CALCS:
        import difflib
        near = difflib.get_close_matches(id, CALCS, 4, 0.4)
        raise ValueError(f"no calculation {id!r}" + (f". Near: {', '.join(near)}" if near else "") + ". Ask cpgQuant for cpgQuantFind")
    return CALCS[id]


def read(calc, args, setup=None):
    """The settings to use: the defaults, then a named setup, then what was asked."""
    args = {k: v for k, v in args.items() if v is not None}
    if setup is not None:
        if setup not in calc.setups:
            raise ValueError(f"setups of {calc.id}: {', '.join(calc.setups) or 'none'}")
        args = {**calc.setups[setup], **args}
    known = {s.id for s in calc.settings}
    if set(args) - known:
        raise ValueError(f"{calc.id} does not take {', '.join(sorted(set(args) - known))}. It takes {', '.join(s.id for s in calc.settings) or 'nothing'}")
    bank = calc.basis == "bank"
    day = calc.setting("day").read(args.get("day"), None) if calc.setting("day") else None
    when = calc.setting("when").read(args.get("when"), None) if calc.setting("when") else "morning"
    ctx = Context(day, when, bank)
    return ctx, {s.id: s.read(args.get(s.id), ctx) for s in calc.settings if s.id != "day"}


class Parts(dict):
    """An answer in parts. One given as a function is worked out when it is first read, so a drawing waits only for what it shows."""

    def __getitem__(self, k):
        v = super().__getitem__(k)
        if callable(v):
            v = self[k] = v()
        return v

    def items(self):
        return [(k, self[k]) for k in self]


def run(id, setup=None, **args):
    """Run a calculation by name. Settings left out keep their defaults; unknown ones are refused."""
    c = find(id)
    ctx, values = read(c, args, setup)
    result = c.run(ctx, **{k: v for k, v in values.items() if k not in CLOCK})
    import numpy
    import scipy
    made = {"code": _code(), "numpy": numpy.__version__, "scipy": scipy.__version__}
    out = {"measure": c.id, "title": c.title, "basis": BASIS[c.basis]}
    if c.basis != "example":
        made["market"] = fingerprint(ctx.market.path)
        out["asOf"] = {"day": ctx.day, "recordsOfEvening": ctx.book.evening if c.basis == "bank" else ctx.market.evening}
    if c.basis == "bank" or "records" in ctx.__dict__:
        made["cpgData"] = fingerprint((ctx.records if "records" in ctx.__dict__ else ctx.book.data).path)
    return {**out, "args": values | ({"day": ctx.day} if c.setting("day") else {}), "result": _plain(result), "assumptions": [*c.how, *ctx.said], "madeFrom": made}


def _plain(v):
    """Numbers and lists that JSON can hold."""
    if isinstance(v, dict):
        return {str(k): _plain(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [_plain(x) for x in v]
    if hasattr(v, "item") and getattr(v, "ndim", 1) == 0:
        v = v.item()
    elif hasattr(v, "tolist"):
        return _plain(v.tolist())
    return _clean(v)
