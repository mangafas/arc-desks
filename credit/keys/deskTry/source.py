import sys

sys.path.insert(0, "../desk/lib")
from bank import *

MOVES = {"near": ("close",), "limits": ("close", "scale"), "ending": ("months",), "aged": ("old",), "gaps": ("gap",)}


def deskTry(figure="near", day=None, close=None, scale=None, months=None, old=None, days=None, gap=None, sector=None, **more):
    m = Morning(day)
    held = {"close": float(close or 0.9), "scale": float(scale or 1), "months": int(months or 12), "old": int(old or 5), "days": int(days or 5), "gap": float(gap or 0.1)}
    limits = q("select value_m, limit_m, scope from limit_day where day = ?", m.evening)
    rows = positions(m, held["days"])

    def work(at):
        if figure == "near":  # borrowers past the share of their limit that counts as close
            return sum(1 for x in rows if x["used"] and x["used"] >= 100 * at["close"] and sector in (None, x["sector"]))
        if figure == "limits":
            return sum(1 for x in limits if x["value_m"] >= at["close"] * at["scale"] * x["limit_m"])
        if figure == "ending":
            until = (dt.date.fromisoformat(m.evening) + dt.timedelta(days=round(30.44 * at["months"]))).isoformat()
            return r(one("""select sum(d.notional_m) total from hedge_day d join hedge h using(hedge) join company c on c.company = h.company
                            where d.day = ? and h.end_date <= ? and (? is null or c.sector = ?)""", m.evening, until, sector, sector)["total"] or 0)
        if figure == "aged":
            return sum(1 for x in rows if x["net"] > 0 and (x["age"] is None or x["age"] >= at["old"]) and sector in (None, x["sector"]))
        if figure == "gaps":
            return one("select count(*) n from report_day where day <= ? and day > ? and abs(gap_m) >= ?", m.evening, m.back(20), at["gap"])["n"]
        raise ValueError(f"no figure {figure}")
    return {name: [work({**held, name: value}) for value in values] for name, values in (more.get("try") or {}).items() if name in MOVES[figure]}
