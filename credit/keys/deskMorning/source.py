import sys

sys.path.insert(0, "../desk/lib")
from bank import *

def deskMorning(view="list", day=None, old=None, sector=None):
    m, old = Morning(day), int(old or 5)
    who = names()
    rows = {row["id"]: row for row in positions(m, 1)}
    fits = lambda company: sector is None or (company in who and who[company]["sector"] == sector)
    if view == "list":
        # The list of a day is made that morning from the evening before. The newest morning has none yet: the last one made.
        at = one("select max(day) day from morning_name where day <= ?", m.asked or m.evening)["day"]
        found = q("select * from morning_name where day = ? order by place", at)
        return [{"id": x["company"], "place": x["place"], "name": who[x["company"]]["name"], "why": sentence(x["why"]), "spread": r(x["spread_bp"], 1),
                 "change": r(x["change_bp"], 1), "committed": r(x["committed_m"]), "drawn": r(x["drawn_m"]), "protection": r(x["protection_m"]),
                 "age": rows[x["company"]]["age"], "stale": (rows[x["company"]]["age"] or 0) >= old,
                 "restricted": "Restricted" if x["restricted"] else None, "stop": bool(x["restricted"]),
                 "picked": "Yes" if x["picked"] else "No", "made": at, "day": m.asked} for x in found if fits(x["company"])]
    if view == "figures":
        listed = deskMorning("list", day, old, sector)
        moved = [x for x in listed if x["change"]]
        aged = [x for x in rows.values() if fits(x["id"]) and x["net"] > 0 and (x["age"] is None or x["age"] >= old)]
        live = [x for x in rows.values() if fits(x["id"]) and x["net"] > 0]
        left = deskMorning("open", day, old, sector)
        news = deskMorning("news", day, old, sector)
        return [
            {"id": "listed", "label": "Names on the list", "value": len(listed), "note": f"made {long_day(listed[0]['made'])}" if listed else "none"},
            {"id": "moved", "label": "Largest move", "value": max(moved, key=lambda x: abs(x["change"]))["change"] if moved else None, "unit": "bp",
             "digits": 0, "signed": True, "red": False, "note": max(moved, key=lambda x: abs(x["change"]))["name"] if moved else "no spread moved"},
            {"id": "open", "label": "Left open", "value": len(left), "note": "orders, items and gaps"},
            {"id": "news", "label": "Company news", "value": len(news), "note": f"on {long_day(m.evening)}"},
            {"id": "aged", "label": "Prices without a trade", "value": len(aged), "note": f"for {old} days or more, of {len(live)}",
             "help": "The last public trade is that old. The price since then moved with an index"},
        ]
    if view == "open":
        orders = q("select * from trade_order where placed_at < ? and (closed_on is null or closed_on >= ?)", m.before, m.before)
        found = [{"id": f"order {x['trade_order']}", "kind": "Order", "about": who[x["company"]]["name"], "company": x["company"], "since": x["placed_at"][:10],
                  "words": f"{'Buy' if x['side'] != 'end' else 'End'} {x['wanted_m']:g} of protection"} for x in orders]
        found += [{"id": f"item {x['item']}", "kind": "Open item", "about": who.get(x["company"], {}).get("name"), "company": x["company"],
                   "since": x["opened_on"], "words": x["words"]} for x in
                  q("select * from open_item where opened_on < ? and (closed_on is null or closed_on >= ?)", m.before, m.before)]
        found += [{"id": f"break {x['break']}", "kind": "Systems differ", "about": who.get(x["company"], {}).get("name"), "company": x["company"],
                   "since": x["found_on"], "words": x["words"]} for x in
                  q("select * from system_break where found_on < ? and (fixed_on is null or fixed_on >= ?)", m.before, m.before)]
        return [{**x, "day": m.asked, "waited": business(x["since"], m.evening)} for x in sorted(found, key=lambda x: x["since"]) if sector is None or fits(x["company"])]
    if view == "news":
        found = q("select * from announcement where known_on = ? order by public_at", m.evening)
        return [{"id": x["filing"], "company": x["company"], "name": who[x["company"]]["name"], "kinds": sentence(x["kinds"]), "at": x["public_at"],
                 "net": rows[x["company"]]["net"], "words": (x["says"] or "")[:300], "day": m.asked} for x in found if fits(x["company"])]
    if view == "aged":
        found = [x for x in rows.values() if x["net"] > 0 and fits(x["id"]) and x["age"] is not None]
        bands = (("0", 0, 0), ("1 to 4", 1, 4), ("5 to 19", 5, 19), ("20 to 59", 20, 59), ("60 or more", 60, 10**6))
        return [{"id": label, "band": label, "net": r(sum(x["net"] for x in found if low <= x["age"] <= high)),
                 "names": sum(low <= x["age"] <= high for x in found)} for label, low, high in bands]
    if view == "moves":
        found = sorted((x for x in rows.values() if x["net"] > 0 and fits(x["id"]) and x["spreadChange"]), key=lambda x: -abs(x["spreadChange"]))[:12]
        return found
    raise ValueError(f"no view {view}")
