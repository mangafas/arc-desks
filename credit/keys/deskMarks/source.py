import sys

sys.path.insert(0, "../desk/lib")
from bank import *

HOW = {"by hand": "By hand", "carried forward": "Carried forward", "moved with the index": "Moved with the index", "traded": "Traded that day"}


def deskMarks(view="figures", day=None, gap=None):
    m, who, gap = Morning(day), names(), float(gap or 0.1)
    last = one("select * from mark_month where month_end < ? order by month_end desc limit 1", m.before)
    if view == "figures":
        signed = one("select * from report_day where day = ?", m.evening)
        how = {x["how"]: x["n"] for x in q("select how, count(*) n from mark_day where day = ? group by 1", m.evening)}
        breaks = q("select 1 from system_break where found_on < ? and (fixed_on is null or fixed_on >= ?)", m.before, m.before)
        large = one("select count(*) n, sum(abs(gap_m) >= ?) big from report_day where day <= ? and day > ?", gap, m.evening, m.back(20))
        return [
            {"id": "official", "label": "Hedge P&L", "value": r(signed["official_m"], 2), "unit": "$m", "digits": 2, "signed": True, "red": False, "note": long_day(m.evening)},
            {"id": "gap", "label": "Trader against report", "value": r(signed["gap_m"], 3), "unit": "$m", "digits": 3, "signed": True, "red": False, "flag": abs(signed["gap_m"]) >= gap,
             "note": f"{large['big']} of the last {large['n']} at {gap:g} or more"},
            {"id": "traded", "label": "Marks from a trade", "value": how.get("traded", 0), "note": f"of {sum(how.values())} that evening"},
            {"id": "outside", "label": "Outside tolerance", "value": last.get("outside"), "note": f"of {last['names']} checked, {long_day(last['month_end'])}" if last else "no month end yet"},
            {"id": "breaks", "label": "System differences open", "value": len(breaks), "note": "treasury and risk against the book"},
        ]
    if view == "gaps":
        return [{"id": x["day"], "day": x["day"], "gap": r(x["gap_m"], 3)} for x in q("select day, gap_m from report_day where day <= ? order by day", m.evening)]
    if view == "causes":
        return [{"id": x["cause"], "cause": sentence(x["cause"]), "amount": r(x["amount"], 2), "days": x["n"]} for x in
                q("select cause, sum(abs(amount_m)) amount, count(*) n from report_gap where day <= ? group by 1", m.evening)]
    if view == "how":
        found = q("select substr(day, 1, 7) month, how, count(*) n from mark_day where day <= ? group by 1, 2", m.evening)
        total = {}
        for x in found:
            total[x["month"]] = total.get(x["month"], 0) + x["n"]
        order = list(HOW)[::-1]
        return [{"id": f"{x['month']} {x['how']}", "month": month_name(x["month"]), "how": HOW[x["how"]], "share": r(100 * x["n"] / total[x["month"]], 1)}
                for x in sorted(found, key=lambda x: (x["month"], order.index(x["how"])))]
    if view == "checks":
        return [{"id": x["month_end"], "month": x["month_end"], "names": x["names"], "outside": x["outside"], "adjusted": x["adjustment_m"], "leaning": x["leaning_one_way"], "words": x["words"]}
                for x in q("select * from mark_month where month_end < ? order by month_end desc", m.before)]
    if view == "outside":
        return [{"id": f"{x['month_end']} {x['company']}", "month": x["month_end"], "company": x["company"], "name": who[x["company"]]["name"], "desk": r(x["desk_spread_bp"], 1),
                 "independent": r(x["independent_bp"], 1), "apart": r(x["desk_spread_bp"] - x["independent_bp"], 1), "tolerance": r(x["tolerance_bp"], 1), "from": sentence(x["came_from"]),
                 "oldest": x["oldest_days"], "adjustment": x["adjustment_m"], "day": m.asked}
                for x in q("select * from mark_check where result <> 'inside' and independent_bp is not null and month_end < ? order by month_end desc, abs(desk_spread_bp - independent_bp) desc", m.before)]
    if view == "breaks":
        return [{"id": str(x["break"]), "system": sentence(x["system"]), "cause": sentence(x["cause"]), "company": x["company"], "name": who.get(x["company"], {}).get("name"), "opened": x["opened_on"],
                 "found": x["found_on"], "fixed": x["fixed_on"] if x["fixed_on"] and x["fixed_on"] < m.before else None, "unseen": business(x["opened_on"], x["found_on"]), "biggest": x["biggest_m"],
                 "words": x["words"], "day": m.asked} for x in q("select * from system_break where found_on < ? order by found_on desc", m.before)]
    raise ValueError(f"no view {view}")
