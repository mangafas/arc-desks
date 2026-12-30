"""What several calculations share."""
import ast
import bisect
import importlib
import math
from functools import cache, cached_property, lru_cache
from pathlib import Path
from statistics import median

import numpy as np

from ..calc import *  # noqa: F401,F403
from ..calc import Context  # noqa: F401
from ..issuers import NOT_THEIRS
from ..market import Market

ROOT = Path(__file__).resolve().parents[1]
LETTERS = ["AAA", "AA+", "AA", "AA-", "A+", "A", "A-", "BBB+", "BBB", "BBB-", "BB+", "BB", "BB-", "B+", "B", "B-", "CCC+", "CCC", "CCC-", "CC", "C"]
STEP = {r: i for i, r in enumerate(LETTERS)}
CLASSES = ["AA and above", "A", "BBB", "BB", "B", "CCC and below"]
BOND_INDEX = {"AAA": "BAMLC0A1CAAA", "AA": "BAMLC0A2CAA", "A": "BAMLC0A3CA", "BBB": "BAMLC0A4CBBB", "BB": "BAMLH0A1HYBB", "B": "BAMLH0A2HYB", "CCC": "BAMLH0A3HYC"}
PRICE_OF_RISK = Num("priceOfRisk", "Market price of risk (λ)", 0.4, 0, 1.5, 0.05, help="About 0.4 in Bohn and Stein")
WITH_MARKET = Num("correlation", "Correlation with the market (R)", 0.5, 0.05, 0.95, 0.05)
USUAL_PREMIUM = PRICE_OF_RISK.start * WITH_MARKET.start  # λR: what a standard deviation of asset volatility earns over the risk-free rate
OTHER = COMPANY.but(id="other", label="Second company", start="AAL")
SPREAD = Num("spread", "Swap spread", None, 1, 5000, 1, "bp", "Empty uses the company's own")


def second(ctx, company, other):
    """The second company. When it is the first one, the peer in its sector with the nearest spread."""
    if other != company:
        return other
    m = ctx.market
    of = lambda k: (m.companies[k]["sector"] != m.companies[company]["sector"], abs(m.levels[k] - m.levels[company]), k)
    other = min((k for k in m.levels if k != company), key=of)
    ctx.say(f"The second company was the same as the first, so it is {m.companies[other]['name']}, the peer with the nearest spread.")
    return other


@lru_cache(maxsize=None)
def bohn(name):
    """A calculator of Bohn and Stein, as copied: the last function of its file."""
    last = [n.name for n in ast.parse((ROOT / "bohnstein" / f"{name}.py").read_text()).body if isinstance(n, ast.FunctionDef)][-1]
    return getattr(importlib.import_module(f"cpgquant.bohnstein.{name}"), last)


def klass(step):
    """Which of CLASSES a rating step is in."""
    return 0 if step <= 3 else 1 if step <= 6 else 2 if step <= 9 else 3 if step <= 12 else 4 if step <= 15 else 5


def rank(values, x):
    """The share of values below x."""
    v = np.asarray(values, float)
    return float(((v < x).sum() + (v == x).sum() / 2) / len(v))


def steps_back(market, n):
    return market.level_on(market.back(n))


def contract_end(day, years):
    """When a new swap for this many years ends. Since December 2015 new contracts roll twice a year, on 20 March and 20 September."""
    y, md = int(day[:4]), day[5:]
    if "03-20" <= md < "09-20":
        return f"{y + years}-06-20"
    return f"{y + years - (md < '03-20')}-12-20"


def ratings_end(ctx):
    """The last day up to which every rating action has been published. Counting the quiet time after it would look like calm."""
    done = ctx.records.rows("select max(about_on) d from rating_history where agency = 'Egan-Jones' and published_on <= ?", ctx.market.days[-1])[0]["d"]
    return min(done, ctx.market.evening)


def rating_rows(ctx, withdrawn=False):
    """Every long-term Egan-Jones rating action up to this evening, oldest first. A handful dated after the complete history are left out."""
    ctx.say(f"The rating history is Egan-Jones's, the only free one. It comes two years late, so it stops in {month(ratings_end(ctx))}, and only its subscribers had each rating on the day.")
    return _history(ctx, withdrawn)


def _history(ctx, withdrawn):
    rows = ctx.records.rows("select company, rating, action, about_on from rating_history where agency = 'Egan-Jones' and about_on <= ? order by about_on, rowid", ratings_end(ctx))
    return [r | {"step": STEP.get(r["rating"])} for r in rows if (r["company"], r["about_on"], r["rating"]) not in NOT_THEIRS and (withdrawn or r["rating"] in STEP)]


def filed_ratings(ctx):
    """What S&P, Moody's and Fitch rated each company, as its own filings said, oldest first. `rating` is in the agency's own letters. Ratings of junior notes alone are left out."""
    return ctx.records.rows("select company, agency, rating, step - 1 as step, known_on from rating where agency in ('S&P', 'Moody''s', 'Fitch') and step is not null and coalesce(note, '') not like 'these are for the junior%' and known_on <= ? order by known_on, id", ctx.market.evening)


class Ratings:
    """The rating of each company as known on any evening up to this one. A withdrawn one is none.

    The middle of S&P, Moody's and Fitch where there are three and the lower of two, as Basel has it (CRE21). Without any, Egan-Jones's last."""

    def __init__(self, ctx):
        self.history, self.end, self.filed = _history(ctx, True), ratings_end(ctx), filed_ratings(ctx)
        ctx.say(f"Ratings are those of S&P, Moody's and Fitch, as each company's filings last stated them: the middle of three, the lower of two. A company whose filings name none keeps its Egan-Jones rating of {month(self.end)}.")

    def on(self, day):
        out = {r["company"]: r | {"by": "Egan-Jones", "asOf": min(day, self.end)} for r in self.history if r["about_on"] <= day}
        out, stated = {c: r for c, r in out.items() if r["step"] is not None}, {}
        for r in self.filed:
            if r["known_on"] <= day:
                stated.setdefault(r["company"], {})[r["agency"]] = r
        for c, by in stated.items():
            step = sorted(r["step"] for r in by.values())[len(by) // 2]
            out[c] = {"company": c, "rating": LETTERS[step], "step": step, "by": ", ".join(f"{a} {by[a]['rating']}" for a in ("S&P", "Moody's", "Fitch") if a in by), "asOf": max(r["known_on"] for r in by.values())}
        return out


def latest_ratings(ctx):
    """The rating each company has now."""
    return Ratings(ctx).on(ctx.market.evening)


def egan_jones_ratings(ctx):
    """The last Egan-Jones rating of each company, for a model fitted to that history."""
    return {c: r for c, r in {r["company"]: r for r in rating_rows(ctx, withdrawn=True)}.items() if r["step"] is not None}


def month(day):
    """2025-11-14 as Nov 2025."""
    _, name, year = said(day).split(" ")
    return f"{name[:3]} {year}"


def bonds(ctx, company=None):
    """Bond prices the funds reported last, with the yield and the spread over Treasuries each one gives."""
    from datetime import date

    from scipy.optimize import brentq
    m = ctx.market
    end = ctx.records.rows("select max(about_on) d from fund_price where kind = 'bond' and known_on <= ? and strftime('%d', about_on) > '27'", m.day)[0]["d"]
    if not end:
        raise ValueError("no fund had published bond prices by then: they start on 2025-07-23")
    ctx.say(f"Bond prices are the middle of what registered funds reported for {end}, made public about two months later.")
    curve = _treasury_on(m, end)
    out = []
    for r in ctx.records.rows("select f.company, c.name, c.sector, f.title, f.cusip, f.end_date, f.coupon, f.price, f.holdings, f.about_on from fund_price f join company c using(company) where f.kind = 'bond' and f.about_on = ? " + ("and f.company = ? " if company else "") + "order by f.company, f.end_date, f.cusip", *([end, company] if company else [end])):
        years = (date.fromisoformat(r["end_date"]) - date.fromisoformat(end)).days / 365.25 if r["end_date"] else 0
        if not 0.75 <= years <= 32 or r["coupon"] is None or not 20 < r["price"] < 180:
            continue
        n = math.ceil(years * 2 - 1e-9)
        times = np.array([years - k / 2 for k in range(n)][::-1])
        accrued = r["coupon"] / 2 * (1 - times[0] * 2)
        flows = np.full(n, r["coupon"] / 2)
        flows[-1] += 100
        worth = lambda s, base=np.interp(times, *curve): float(flows @ np.exp(-(base + s) * times)) - r["price"] - accrued
        try:
            s = brentq(worth, -0.05, 1.5)
        except ValueError:
            continue
        out.append(r | {"years": years, "accrued": accrued, "spread": 1e4 * s})
    return end, curve, out


def _treasury_on(market, day):
    from ..market import TREASURY
    ys, rs = [], []
    for t, s in TREASURY.items():
        v = [x for d, x in market.series(s, "2024-01-01") if d <= day]
        ys.append(t)
        rs.append(2 * math.log(1 + v[-1] / 200))
    return ys, rs


class Evening(Market):
    """The market as known on an earlier evening. Accounts are worked out again only when a new filing is known."""

    def __init__(self, market, day, filed, seen):
        self.path, self.db, self.days, self.day, self.evening = market.path, market.db, market.days, day, day
        self._filed, self._seen = filed, seen

    def accounts(self, id):
        key = id, bisect.bisect_right(self._filed.get(id, ()), self.day)
        if key not in self._seen:
            self._seen[key] = super().accounts(id)
        return dict(self._seen[key])


def filings(market):
    """{company: [the days its filings became known]}"""
    out = {}
    for r in market.rows("select distinct company, known_on from account order by known_on"):
        out.setdefault(r["company"], []).append(r["known_on"])
    return out


def structural(f, rate, years=1.0):
    """Merton's two equations for one firm: what its assets are worth and how much they move."""
    return bohn("merton")(debt=f["defaultPoint"], rate=rate, maturity=years, equity=f["equity"], equityVolatility=f["equityVolatility"])


def finance_arm(ctx, company):
    if company in ("F", "GM", "TM", "HMC", "NSANY", "CAT", "DE", "STLA"):
        ctx.say("This company lends to its own customers. Those debts are in its accounts and make it look far more indebted than it is.")


def corr(a, b):
    a, b = np.asarray(a, float), np.asarray(b, float)
    return float(np.corrcoef(a, b)[0, 1])
