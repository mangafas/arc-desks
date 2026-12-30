import sys

sys.path.insert(0, "../desk/lib")
from bank import *

SCOPES = {"company": "Borrower", "sector": "Sector", "portfolio": "Book"}


def deskLimits(view="figures", day=None, close=None, scale=None, scope=None):
    m, close, scale = Morning(day), float(close or 0.9), float(scale or 1)
    who = names()
    label = lambda x: who[x["name"]]["name"] if x["scope"] == "company" else x["name"]
    was = {(x["scope"], x["name"], x["measure"]): x["value_m"] for x in q("select * from limit_day where day = ?", m.back(5))}
    found = []
    for x in q("select * from limit_day where day = ?", m.evening):
        limit = x["limit_m"] * scale
        digits = 3 if x["scope"] == "portfolio" else 1
        found.append({"id": f"{x['scope']} {x['name']} {x['measure']}", "scope": SCOPES[x["scope"]], "name": label(x), "company": x["name"] if x["scope"] == "company" else None,
                      "sector": x["name"] if x["scope"] == "sector" else None,
                      "measure": sentence(x["measure"]), "label": label(x) + ("" if x["measure"] == "net" else f", {x['measure']}"),
                      "value": r(x["value_m"], digits), "limit": r(limit, digits), "used": r(100 * x["value_m"] / limit, 1),
                      "room": r(limit - x["value_m"], digits), "over": x["value_m"] > limit + 1e-9, "before": before if (before := was.get((x["scope"], x["name"], x["measure"]))) is not None and round(before) != round(x["value_m"]) else None,
                      "near": close, "daysOver": x["days_over"], "day": m.asked, "open": x["name"]})
    found.sort(key=lambda x: -x["used"])
    if scope:
        found = [x for x in found if x["scope"] == scope]
    if view == "figures":
        over, near = [x for x in found if x["over"]], [x for x in found if not x["over"] and x["used"] >= close * 100]
        told = [x for x in deskLimits("notices", day) if scope in (None, x["scope"])]
        standing = [x for x in told if x["state"] == "Open"]
        return [
            {"id": "over", "label": "Over limit", "value": len(over), "flag": bool(over), "note": f"of {len(found)} limits"},
            {"id": "near", "label": f"Above {close:.0%} of the limit", "value": len(near), "note": near[0]["label"] if near else "none"},
            {"id": "least", "label": "Fullest", "value": found[0]["used"], "unit": "%", "digits": 1, "note": found[0]["label"], "flag": found[0]["over"]},
            {"id": "notices", "label": "Notices open", "value": len(standing), "note": f"{len(told)} since {since()}"},
        ]
    if view == "fullest":
        return found[:15]
    if view == "all":
        return found
    if view == "months":
        rows = q("""select substr(day, 1, 7) month, name, max(value_m / limit_m) used from limit_day
                    where scope = 'sector' and measure = 'net' and day <= ? group by 1, 2 order by 1, 2""", m.evening)
        return [{"id": f"{x['name']} {x['month']}", "sector": x["name"], "month": month_name(x["month"]), "used": r(100 * x["used"] / scale, 0)} for x in rows]
    if view == "notices":
        rows = q("select * from limit_notice where sent_at < ? order by sent_at desc", m.before)
        return [{"id": f"notice {x['notice']}", "sent": x["sent_at"][:10], "scope": SCOPES[x["scope"]], "name": label(x), "measure": sentence(x["measure"]),
                 "company": x["name"] if x["scope"] == "company" else None, "over": x["over_m"], "cause": sentence(x["cause"]), "answer": x["answer"],
                 "closed": x["closed_on"] if x["closed_on"] and x["closed_on"] < m.before else None,
                 "state": "Closed" if x["closed_on"] and x["closed_on"] < m.before else "Open", "day": m.asked} for x in rows]
    if view == "changed":
        rows = q("""select s.*, (select amount_m from limit_set o where o.scope = s.scope and o.name = s.name and o.measure = s.measure
                    and o.from_on < s.from_on order by o.from_on desc limit 1) was from limit_set s where s.from_on < ? order by s.from_on desc""", m.before)
        return [{"id": str(x["id"]), "from": x["from_on"], "name": label(x), "company": x["name"] if x["scope"] == "company" else None,
                 "measure": sentence(x["measure"]), "was": x["was"], "now": x["amount_m"], "until": x["until_on"], "by": role(x["set_by"]), "why": x["why"], "day": m.asked}
                for x in rows if x["was"] is not None][:12]
    raise ValueError(f"no view {view}")
