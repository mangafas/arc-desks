import sys

sys.path.insert(0, "../desk/lib")
from bank import *

def deskSales(view="figures", day=None, sector=None, buyer=None):
    m, who = Morning(day), names()
    rows = []
    for x in q("select * from sale where agreed_on < ? order by agreed_on desc", m.before):
        done = bool(x["settled_on"] and x["settled_on"] < m.before)
        steps = q("select * from sale_step where sale = ? and on_day < ? order by on_day", x["sale"], m.before)
        rows.append({"id": str(x["sale"]), "sale": x["sale"], "company": x["company"], "name": who[x["company"]]["name"], "sector": who[x["company"]]["sector"],
                     "loan": x["loan"], "agreed": x["agreed_on"], "amount": x["amount_m"], "price": x["price"], "buyer": sentence(x["buyer"]), "how": sentence(x["how"]),
                     "state": "Settled" if done else steps[-1]["step"] if steps else "Agreed", "waiting": None if done or not steps else steps[-1]["waiting_for"],
                     "settled": x["settled_on"] if done else None, "took": business(x["agreed_on"], x["settled_on"] if done else m.evening),
                     "under": r(100 - x["price"], 2), "lost": r(x["amount_m"] * (100 - x["price"]) / 100, 2), "done": done, "day": m.asked, "steps": steps})
    rows = [x for x in rows if sector in (None, x["sector"]) and buyer in (None, x["buyer"])]
    if view == "figures":
        live, done = [x for x in rows if not x["done"]], [x for x in rows if x["done"]]
        took = sorted(x["took"] for x in done)
        amount = sum(x["amount"] for x in rows)
        return [
            {"id": "open", "label": "Not yet settled", "value": r(sum(x["amount"] for x in live)), "unit": "$m", "digits": 0, "note": f"{len(live)} sales"},
            {"id": "sold", "label": "Settled", "value": r(sum(x["amount"] for x in done)), "unit": "$m", "digits": 0, "note": f"{len(done)} sales since {since()}"},
            {"id": "took", "label": "Days to settle", "value": took[len(took) // 2] if took else None, "digits": 0, "note": f"in the middle, {took[-1]} at most" if took else "none settled", "help": "Business days from the call to the cash"},
            {"id": "price", "label": "Average price", "value": r(sum(x["amount"] * x["price"] for x in rows) / amount) if amount else None, "digits": 2, "note": "of 100, by amount"},
        ]
    if view == "days":
        return [{**x, "label": f"{x['name']}, {long_day(x['agreed'])}", "kind": "Settled" if x["done"] else "Open"} for x in rows]
    if view == "steps":
        found = {}
        for x in rows:
            for a, b in zip(x["steps"], x["steps"][1:]):
                found.setdefault(a["waiting_for"] or a["step"], []).append(business(a["on_day"], b["on_day"]))
        return sorted(({"id": sentence(name), "step": sentence(name), "days": r(sum(took) / len(took), 1), "count": len(took)} for name, took in found.items()), key=lambda x: -x["days"])
    if view == "buyers":
        found = {}
        for x in rows:
            at = found.setdefault(x["buyer"], {"amount": 0, "sales": 0})
            at["amount"] += x["amount"]
            at["sales"] += 1
        return [{"id": name, "buyer": name, "amount": r(at["amount"]), "sales": at["sales"]} for name, at in found.items()]
    if view == "all":
        return [{key: value for key, value in x.items() if key != "steps"} for x in rows]
    raise ValueError(f"no view {view}")
