"""Public market history as it stood on a morning: spreads, indexes, rates, shares and company accounts.

`Market(day)` sees what was known before that morning's opening, and nothing later. Money is in millions, spreads in basis points,
rates and returns are fractions (0.04 is 4%).
"""
import bisect
import json
import math
import os
import sqlite3
from functools import cached_property, lru_cache
from pathlib import Path

import numpy as np

from .data import HERE

FLOWS = ("revenue", "operating_income", "net_income", "pretax_income", "tax", "interest", "depreciation", "operating_cash_flow", "capital_spending", "dividends")
TREASURY = {1 / 12: "DGS1MO", 0.25: "DGS3MO", 0.5: "DGS6MO", 1: "DGS1", 2: "DGS2", 3: "DGS3", 5: "DGS5", 7: "DGS7", 10: "DGS10", 20: "DGS20", 30: "DGS30"}


def store() -> Path:
    """CPG_MARKET, else the store beside this library in a home, else the one built in this repository."""
    named = os.environ.get("CPG_MARKET")
    options = [Path(named)] if named else [HERE.parents[2] / "market.sqlite", HERE.parents[3] / "data/quant-sources/market.sqlite"]
    for p in options:
        if p.is_file():
            return p
    raise FileNotFoundError("no market store at " + " or ".join(map(str, options)) + ". Make it with: bin/quant data")


@lru_cache(maxsize=4)
def _open(path):
    db = sqlite3.connect(f"{Path(path).resolve().as_uri()}?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    return db


def _months(a, b):
    """Whole months from day `a` to day `b`, both the end of a month or near it."""
    from datetime import date
    return round((date.fromisoformat(b) - date.fromisoformat(a)).days / 30.44)


class Market:
    def __init__(self, day=None, path=None):
        self.path = Path(path) if path else store()
        self.db = _open(str(self.path))
        self.days = [r[0] for r in self.db.execute("select day from day order by day")]
        self.day = day or _after(self.days[-1])
        if len(self.day) != 10 or self.day <= self.days[0]:
            raise ValueError(f"day must be a date after {self.days[0]}, such as 2026-06-30")
        self.evening = self.days[bisect.bisect_left(self.days, self.day) - 1]
        if self.day > _after(self.days[-1]):
            raise ValueError(f"the market store ends on the evening of {self.days[-1]}. Bring it up to date with: bin/quant data")

    def rows(self, sql, *args):
        return [dict(r) for r in self.db.execute(sql, args)]

    # ------------------------------------------------------------ companies
    @cached_property
    def companies(self):
        return {r["company"]: r for r in self.rows("select * from company order by name")}

    def company(self, id):
        if id in self.companies:
            return self.companies[id]
        near = [c for c in self.companies.values() if str(id).lower() in (c["name"].lower(), c["ticker"].lower() if c["ticker"] else "")] or [c for c in self.companies.values() if str(id).lower() in c["name"].lower()]
        if len(near) == 1:
            return near[0]
        raise ValueError(f"no company {id!r}" + (f". Did you mean {', '.join(c['company'] for c in near[:6])}?" if near else ". Ask cpgQuant for cpgQuantData {\"sql\": \"select company, name from company\"}"))

    # ------------------------------------------------------------ spreads
    def back(self, days):
        """The business day `days` before this evening, or the first one."""
        return self.days[max(0, self.days.index(self.evening) - days)]

    def spreads(self, company, days=None):
        """[(day, spread)] up to this evening."""
        return [(r["day"], r["spread_bp"]) for r in self.rows("select day, spread_bp from spread_day where company = ? and day between ? and ? order by day", company, self.back(days) if days else self.days[0], self.evening)]

    def spread(self, company):
        r = self.rows("select * from spread_day where company = ? and day = ?", company, self.evening)
        if not r:
            raise ValueError(f"no swap spread for {company} on {self.evening}")
        return r[0]

    @cached_property
    def levels(self):
        """Every company's spread this evening."""
        return {r["company"]: r["spread_bp"] for r in self.rows("select company, spread_bp from spread_day where day = ?", self.evening)}

    def level_on(self, day):
        return {r["company"]: r["spread_bp"] for r in self.rows("select company, spread_bp from spread_day where day = ?", day)}

    def swap_index(self, name, days=None):
        return [(r["day"], r["spread_bp"]) for r in self.rows("select day, spread_bp from swap_index_day where swap_index = ? and known_on <= ? and day >= ? order by day", name, self.day, self.back(days) if days else "")]

    # ------------------------------------------------------------ rates and the economy
    def series(self, id, since=""):
        return [(r["about_on"], r["value"]) for r in self.rows("select about_on, value from series_day where series = ? and known_on <= ? and about_on >= ? order by about_on", id, self.day, since)]

    def last(self, id):
        r = self.rows("select about_on, value from series_day where series = ? and known_on <= ? order by about_on desc limit 1", id, self.day)
        if not r:
            raise ValueError(f"no {id} known by {self.day}")
        return r[0]["value"]

    def treasury(self):
        """{years: yield} as published."""
        return {t: self.last(s) / 100 for t, s in TREASURY.items()}

    @cached_property
    def curve(self):
        """Discounting: Treasury yields turned into continuous rates and used as if they were zero-coupon rates."""
        y = {t: v for t, v in self.treasury().items() if 0.25 <= t <= 10}
        return {"tenors": list(y), "zero_rates": [2 * math.log(1 + v / 2) for v in y.values()]}

    def rate(self, years):
        """The continuous rate for this many years."""
        return float(np.interp(years, self.curve["tenors"], self.curve["zero_rates"]))

    def fx(self, to, of):
        """How many `to` one `of` buys."""
        if to == of:
            return 1.0
        in_dollars = {"USD": 1.0, "EUR": self.last("DEXUSEU"), "GBP": self.last("DEXUSUK"), "JPY": 1 / self.last("DEXJPUS"), "CAD": 1 / self.last("DEXCAUS")}
        if to not in in_dollars or of not in in_dollars:
            raise ValueError(f"no exchange rate between {of} and {to}")
        return in_dollars[of] / in_dollars[to]

    # ------------------------------------------------------------ shares
    def shares(self, id, days=None):
        """[(day, close, value of 1 with dividends put back)] up to this evening."""
        r = self.db.execute("select day, close, total_return from share_day where company = ? and day <= ? order by day desc limit ?", (id, self.evening, days + 1 if days else -1)).fetchall()
        if not r:
            raise ValueError(f"no share price for {id}: it is not listed, or left the market during 2026")
        return [tuple(x) for x in r[::-1]]

    def returns(self, id, days=252):
        """{day: daily log return}"""
        p = self.shares(id, days)
        return {b[0]: math.log(b[2] / a[2]) for a, b in zip(p, p[1:])}

    def volatility(self, id, days=252):
        r = list(self.returns(id, days).values())
        if len(r) < 60:
            raise ValueError(f"only {len(r)} share returns for {id}")
        return float(np.std(r, ddof=1) * math.sqrt(252))

    def market_caps(self, id, days=None, currency=None):
        """[(day, market value in millions)]: the price of the day times the shares known then."""
        listing = self.rows("select * from share_listing where company = ?", id)
        out = self.rows("select about_on, known_on, millions from shares_out where company = ? and known_on <= ? order by about_on", id, self.day)
        if not listing:
            raise ValueError(f"no share price for {id}: it is not listed, or left the market during 2026")
        if not out:
            raise ValueError(f"no share count for {id}: its filings do not give one here")
        events = self.rows("select day, ratio, true_split from share_event where company = ? order by day", id)
        fx = self.fx(currency, listing[0]["currency"]) if currency else 1.0
        dates, per, caps = [r["about_on"] for r in out], listing[0]["shares_per_unit"], []
        for day, close, _ in self.shares(id, days):
            r = out[max(0, bisect.bisect_right(dates, day) - 1)]
            price = close * math.prod(e["ratio"] for e in events if e["day"] > day)  # prices are kept adjusted for later splits
            count = r["millions"] * math.prod(e["ratio"] for e in events if e["true_split"] and r["about_on"] < e["day"] <= day)
            caps.append((day, price * count / per * fx))
        return caps

    # ------------------------------------------------------------ accounts
    def accounts(self, id):
        """The newest accounts known: balances at their date, and flows over the last twelve months. Millions, in the company's own currency.

        A flow whose newest figure is more than four months older than the balances is left out: the filer has stopped using that tag."""
        got = {}
        for r in self.rows("select item, about_on, months, value_m, currency, known_on, form from account where company = ? and known_on <= ? order by about_on", id, self.day):
            got.setdefault(r["item"], []).append(r)
        if "assets" not in got:
            raise ValueError(f"no accounts for {id}: it does not file in the United States")
        newest = got["assets"][-1]
        out = {"currency": newest["currency"], "at": newest["about_on"], "knownOn": newest["known_on"], "form": newest["form"]}
        for item, rows in got.items():
            rows = [r for r in rows if r["currency"] == newest["currency"]]
            if item in FLOWS:
                out[item] = self._year(rows) if rows and _months(rows[-1]["about_on"], newest["about_on"]) <= 4 else None
            else:
                near = [r for r in rows if -10 <= (_months(r["about_on"], newest["about_on"])) <= 7]
                out[item] = near[-1]["value_m"] if near else None
        for item in FLOWS + ("equity", "current_assets", "current_liabilities", "long_term_debt", "short_term_debt", "total_debt", "cash", "retained_earnings", "liabilities"):
            out.setdefault(item, None)
        if out["liabilities"] is None and out.get("equity_and_liabilities") and out["equity"] is not None:
            out["liabilities"] = out["equity_and_liabilities"] - out["equity"]
        parts = out["long_term_debt"] + (out["short_term_debt"] or 0) if out["long_term_debt"] is not None else None
        out["debt"] = max((x for x in (parts, out["total_debt"]) if x is not None), default=None)  # a filer may leave the short-term part out of one of them
        if out["debt"] and (out["interest"] or 0) > out["debt"] / 2:
            out["debt"] = None  # a year's interest of half the debt: the tag covers a part of it
        out["ebit"] = out["operating_income"]
        if out["ebit"] is None and out["pretax_income"] is not None and out["interest"] is not None:
            out["ebit"] = out["pretax_income"] + out["interest"]
        return out

    @staticmethod
    def _year(rows):
        """The last twelve months: a full year, or the last full year with this year's part put in and last year's same part taken out."""
        if not rows:
            return None
        at = {(r["about_on"], r["months"]): r["value_m"] for r in rows}
        end = rows[-1]["about_on"]
        if (end, 12) in at:
            return at[(end, 12)]
        for m in (9, 6, 3):
            if (end, m) not in at:
                continue
            full = [v for (d, k), v in at.items() if k == 12 and _months(d, end) == m]
            before = [v for (d, k), v in at.items() if k == m and _months(d, end) == 12]
            if full and before:
                return full[-1] + at[(end, m)] - before[-1]
        quarters = sorted({d: v for (d, k), v in at.items() if k == 3 and 0 <= _months(d, end) <= 10}.items())
        if len(quarters) == 4:
            return sum(v for _, v in quarters)
        years = [(d, v) for (d, k), v in at.items() if k == 12 and _months(d, end) <= 15]
        return max(years)[1] if years else None

    def yearly(self, id, item, years=5):
        """[(end, value)] for the last full years known."""
        return [(r["about_on"], r["value_m"]) for r in self.rows("select about_on, value_m from account where company = ? and item = ? and months = 12 and known_on <= ? and form in ('10-K','20-F','40-F','10-K/A','20-F/A','10-KT') order by about_on desc limit ?", id, item, self.day, years)][::-1]

    def firm(self, id, days=252):
        """What the share-price models need: equity, its volatility, liabilities and the point of default (short-term plus half of long-term, p. 126)."""
        a = self.accounts(id)
        caps = self.market_caps(id, days, a["currency"])
        if not a["liabilities"]:
            raise ValueError(f"the accounts of {id} give no total liabilities")
        short = a["current_liabilities"] if a["current_liabilities"] is not None else a["liabilities"] / 3
        long = max(a["liabilities"] - short, 0)
        return {"accounts": a, "equity": caps[-1][1], "caps": caps, "equityVolatility": self.volatility(id, days), "liabilities": a["liabilities"], "shortTerm": short, "longTerm": long, "defaultPoint": short + long / 2, "splitKnown": a["current_liabilities"] is not None}


def _after(day):
    from .data import _next_weekday
    return _next_weekday(day)
