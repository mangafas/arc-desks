"""What every key of this desk shares: the bank's records as they stood on the morning of a day.

`day` is the morning someone looks from. Only what the bank had by the evening before counts. Without a day it is the
morning after the last evening on record."""
import datetime as dt
import sqlite3

DB = sqlite3.connect("file:cpg.sqlite?mode=ro", uri=True)
DB.row_factory = sqlite3.Row
AFTER = "9999-12-31"


def q(sql, *args):
    return [dict(row) for row in DB.execute(sql, args)]


def one(sql, *args):
    row = DB.execute(sql, args).fetchone()
    return dict(row) if row else {}


def r(value, digits=2):
    return None if value is None else round(value + 0.0, digits)


class Morning:
    """The evening a morning rests on, and evenings before it."""

    def __init__(self, day=None):
        first, last = DB.execute("select min(day), max(day) from portfolio_day").fetchone()
        self.asked = day or None
        self.before = day or (dt.date.fromisoformat(last) + dt.timedelta(1)).isoformat()
        self.evening = DB.execute("select max(day) from portfolio_day where day < ?", (self.before,)).fetchone()[0]
        if self.evening is None:
            raise ValueError(f"the bank's records begin on {first}: ask for a later morning")

    def back(self, days):
        """The evening so many business days earlier, or the first on record."""
        rows = DB.execute("select day from portfolio_day where day <= ? order by day desc limit ?",
                          (self.evening, int(days) + 1)).fetchall()
        return rows[-1][0]


def names():
    return {row["company"]: row for row in q("select company, name, sector, region from company")}


ROLES = {row["person"]: row["does"] for row in q("select person, does from person")}


def role(who):
    """What someone does, in place of who they are: nobody has said who may see names of people."""
    return ROLES.get(who, who)


def sentence(text):
    text = (text or "").strip()
    return text[:1].upper() + text[1:]


def rating(before):
    """The newest rating of each company that a filing had stated by then, S&P before Moody's before Fitch."""
    found = {}
    rank = {"S&P": 0, "Moody's": 1, "Fitch": 2}
    for row in q("""select company, agency, rating, about_on from rating where known_on < ? and rating is not null
                    order by about_on""", before):
        at = found.setdefault(row["company"], {})
        at[row["agency"]] = row
    return {company: min(by.values(), key=lambda row: rank.get(row["agency"], 9)) for company, by in found.items()}


def positions(m, days=5):
    """A row per borrower as of the evening, with what it was `days` business days before."""
    who, then = names(), {row["company"]: row for row in q("select * from position_day where day = ?", m.back(days))}
    price = {row["company"]: row for row in q("select * from spread_day where day = ?", m.evening)}
    said = rating(m.before)
    held = {row["company"] for row in q(
        "select company from restriction where from_at < ? and (until_at is null or until_at >= ?)", m.before, m.before)}
    rows = []
    for row in q("select * from position_day where day = ?", m.evening):
        company, was = row["company"], then.get(row["company"], {})
        level = price.get(company, {})
        last = level.get("last_traded")
        used = row["net_m"] / row["limit_m"] if row["limit_m"] else None
        state = ("Over limit" if used and used > 1 + 1e-9 else "Restricted" if company in held
                 else "Repaid" if not row["committed_m"] else None)
        rows.append({
            "id": company, "company": company, "name": who[company]["name"], "sector": who[company]["sector"],
            "region": who[company]["region"], "grade": row["grade"], "committed": r(row["committed_m"]),
            "drawn": r(row["drawn_m"]), "undrawn": r(row["undrawn_m"]), "protection": r(row["protection_m"]),
            "selling": r(row["sold_open_m"]), "net": r(row["net_m"]), "limit": row["limit_m"],
            "used": r(used * 100, 1) if used is not None else None,
            "room": r(row["limit_m"] - row["net_m"]) if row["limit_m"] else None,
            "over": bool(used and used > 1 + 1e-9),
            "spread": r(level.get("spread_bp"), 1), "mark": r(row["spread_bp"], 1),
            "netChange": r(row["net_m"] - was["net_m"]) if was else None,
            "spreadChange": r(row["spread_bp"] - was["spread_bp"], 1) if was and was["spread_bp"] else None,
            "spreadWas": r(was.get("spread_bp"), 1),
            "traded": last, "age": business(last, m.evening) if last and last <= m.evening else None,
            "rating": said[company]["rating"] if company in said else None,
            "agency": said[company]["agency"] if company in said else None,
            "ratedOn": said[company]["about_on"] if company in said else None,
            "state": state, "day": m.asked})
    return rows


_days = [row[0] for row in DB.execute("select day from portfolio_day order by day")]


def business(start, end):
    """Business days from one evening to another."""
    return sum(1 for day in _days if start < day <= end)


def weekly(days):
    """The last evening of each week, and the last of all: enough points for a line."""
    kept = {}
    for day in days:
        year, week, _ = dt.date.fromisoformat(day).isocalendar()
        kept[(year, week)] = day
    return sorted(kept.values())


def long_day(day):
    """A day in words. A filing sometimes names only the month."""
    if len(day) == 7:
        return dt.date.fromisoformat(day + "-01").strftime("%B %Y")
    value = dt.date.fromisoformat(day)
    return f"{value.day} {value:%B %Y}"


def month_name(month):
    """2025-07 as Jul 25, short enough for the side of a chart."""
    return dt.date.fromisoformat(month[:7] + "-01").strftime("%b %y")


def since():
    """The first month of the bank's records, in words."""
    return dt.date.fromisoformat(one("select min(day) day from portfolio_day")["day"]).strftime("%B %Y")
