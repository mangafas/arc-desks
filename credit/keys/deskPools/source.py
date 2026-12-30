import sys

sys.path.insert(0, "../desk/lib")
from bank import *

def deskPools(view="figures", day=None, pool=None):
    m, who = Morning(day), names()
    pools = [x for x in q("select * from pool where signed_on < ? order by signed_on", m.before) if pool in (None, x["pool"])]
    rounds = [x for x in q("select * from pool_round where round_on < ? order by round_on", m.before) if pool in (None, x["pool"])]
    asked = [x for x in q("select * from pool_question where asked_on < ? order by asked_on desc", m.before) if pool in (None, x["pool"])]
    if view == "figures":
        size = {x["pool"]: x["size_m"] for x in pools}
        size.update({x["pool"]: x["size_after_m"] for x in rounds if x["pool"] in size})
        waiting = [x for x in asked if not x["answered_on"] or x["answered_on"] >= m.before]
        last = rounds[-1] if rounds else None
        return [
            {"id": "size", "label": "Loans in pools", "value": r(sum(size.values())), "unit": "$m", "digits": 0, "note": f"{len(size)} pools signed"},
            {"id": "left", "label": "Left at the last top-up", "value": last["left_m"] if last else None, "unit": "$m", "digits": 0, "note": f"{last['pool']}, {long_day(last['round_on'])}" if last else "no round yet"},
            {"id": "added", "label": "Added", "value": last["added_m"] if last else None, "unit": "$m", "digits": 0, "note": f"{last['names']} names after" if last else "no round yet"},
            {"id": "asked", "label": "Investor questions open", "value": len(waiting), "note": f"of {len(asked)} asked"},
        ]
    if view == "terms":
        return [{"id": x["pool"], "pool": x["pool"], "signed": x["signed_on"], "ends": x["ends_on"], "size": x["size_m"], "takes": sentence(x["investor_takes"]), "premium": x["premium_pct"], "words": x["words"]} for x in pools]
    if view == "sizes":
        return [{"id": f"{x['pool']} {x['round_on']}", "day": x["round_on"], "pool": x["pool"], "left": x["left_m"], "added": x["added_m"], "size": x["size_after_m"]} for x in rounds]
    if view == "rounds":
        return [{"id": f"{x['pool']} {x['round_on']}", "round": x["round_on"], "pool": x["pool"], "left": x["left_m"], "added": x["added_m"], "size": x["size_after_m"], "names": x["names"], "told": x["told_investor_on"], "words": x["words"]} for x in rounds[::-1]]
    if view == "rules":
        found = {}
        for x in q("select * from pool_candidate where round_on < ? and passes = 0", m.before):
            if pool in (None, x["pool"]):
                # A loan can fail on several rules: it counts under each.
                for rule in (x["fails_on"] or "not recorded").split("; "):
                    found[rule] = found.get(rule, 0) + 1
        return [{"id": sentence(name), "rule": sentence(name), "names": count} for name, count in found.items()]
    if view == "questions":
        return [{"id": f"pool {x['question']}", "asked": x["asked_on"], "pool": x["pool"], "question": x["asked"], "answered": x["answered_on"] if x["answered_on"] and x["answered_on"] < m.before else None,
                 "answer": x["answer"] if x["answered_on"] and x["answered_on"] < m.before else None} for x in asked]
    if view == "members":
        found = q("select * from pool_member where from_on < ? and (until_on is null or until_on >= ?) order by amount_m desc", m.before, m.before)
        return [{"id": f"{x['pool']} {x['loan']}", "company": x["company"], "name": who[x["company"]]["name"], "sector": who[x["company"]]["sector"], "pool": x["pool"], "loan": x["loan"], "amount": x["amount_m"], "from": x["from_on"], "day": m.asked}
                for x in found if pool in (None, x["pool"])]
    raise ValueError(f"no view {view}")
