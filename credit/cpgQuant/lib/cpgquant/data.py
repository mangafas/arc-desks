"""The link to cpgData: what the bank had in hand, and nothing it learned later. Amounts are millions of US dollars."""
import hashlib
import math
import os
import sqlite3
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).resolve()
# When a loan in loan_day `d` ends, as agreed by that evening: lenders move the date, and loan.ends_on keeps the first one.
ENDS = "(select t.ends_on from loan_term t where t.loan = d.loan and t.from_on <= d.day order by t.from_on desc limit 1)"


def database() -> Path:
    """CPG_DATA, else the data bag beside this library in a home, else the one built in this repository."""
    named = os.environ.get("CPG_DATA")
    options = [Path(named)] if named else [HERE.parents[3] / "cpgData/cpg.sqlite", HERE.parents[3] / "data/construction/bank-book/built/cpgData/cpg.sqlite"]
    for p in options:
        if p.is_file():
            return p
    raise FileNotFoundError("no cpgData database at " + " or ".join(map(str, options)))


@lru_cache(maxsize=4)
def _hash(path, size, changed):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def fingerprint(path: Path) -> str:
    s = path.stat()
    return _hash(str(path), s.st_size, s.st_mtime_ns)


class Data:
    def __init__(self, path=None):
        self.path = Path(path) if path else database()
        self.db = sqlite3.connect(f"{self.path.resolve().as_uri()}?mode=ro", uri=True)
        self.db.row_factory = sqlite3.Row

    def rows(self, sql, *args):
        return [dict(r) for r in self.db.execute(sql, args)]

    def span(self):
        """The first and the last morning with a book: each sees the evening before."""
        return tuple(_next_weekday(d) for d in self.db.execute("select min(day), max(day) from portfolio_day").fetchone())

    def evening(self, day, when):
        """The evening whose records are in hand. A morning sees the evening before."""
        if when not in ("morning", "evening"):
            raise ValueError("when is morning or evening")
        found = self.db.execute(f"select max(day), (select min(day) from portfolio_day), (select max(day) from portfolio_day) from portfolio_day where day {'<' if when == 'morning' else '<='} ?", (day,)).fetchone()
        if not found[0]:
            raise ValueError(f"the book starts on the evening of {found[1]}")
        if day > found[2] and not (when == "morning" and found[0] == found[2] and day <= _next_weekday(found[2])):
            raise ValueError(f"the book ends on the evening of {found[2]}")
        return found[0]

    def companies(self, evening):
        """One row per company with a loan or protection. Loans are split by kind, because a letter of credit is owed in full."""
        out = self.rows("""select p.company, c.name, c.sector, p.grade, p.protection_m as protection, p.spread_bp as desk_bp, s.spread_bp as market_bp, s.kind as market_kind, s.last_traded
            from position_day p join company c using(company) join spread_day s using(day, company) where p.day = ? order by p.company""", evening)
        loans = {}
        for r in self.rows("""select d.company, l.kind = 'letters of credit' as letters, sum(d.committed_m) as committed, sum(d.drawn_m) as drawn, sum(d.undrawn_m) as undrawn, sum(d.sold_open_m) as sold
            from loan_day d join loan l using(loan) where d.day = ? group by 1, 2 order by 1, 2""", evening):
            loans.setdefault(r.pop("company"), []).append(r)
        for r in out:
            r["loans"] = loans.get(r["company"], [])
        return out

    def hedges(self, evening):
        return self.rows("""select x.hedge, x.company, c.name, x.notional_m as notional, h.end_date as ends, h.coupon_bp as coupon, x.spread_bp as desk_bp, s.spread_bp as market_bp, x.value_m as bank_value, x.per_bp_m as bank_per_bp
            from hedge_day x join hedge h using(hedge) join company c on c.company = x.company join spread_day s on s.day = x.day and s.company = x.company
            where x.day = ? and x.notional_m > 0 order by x.hedge""", evening)

    def rates(self, evening):
        """A two-point curve: SOFR overnight and the five-year Treasury yield, the last of each published by this evening."""
        got = {}
        for series in ("SOFR", "DGS5"):
            r = self.rows("select value, about_on from index_day where series = ? and known_on <= ? order by about_on desc limit 1", series, evening)
            if not r:
                raise ValueError(f"no {series} known by {evening}")
            got[series] = r[0]
        overnight, five = got["SOFR"]["value"] / 100, got["DGS5"]["value"] / 100
        return {"tenors": [1 / 365, 5.0], "zero_rates": [365 * math.log(1 + overnight / 360), 2 * math.log(1 + five / 2)]}, {k: f"{v['value']}% for {v['about_on']}" for k, v in got.items()}


def _next_weekday(day):
    from datetime import date, timedelta
    d = date.fromisoformat(day) + timedelta(days=1)
    while d.weekday() > 4:
        d += timedelta(days=1)
    return d.isoformat()
