import sys

sys.path.insert(0, "../desk/lib")
from bank import *

PAGES = {"requests": "requests", "over": "limits", "morning": "morning", "left": "morning", "early": "hedges"}


def deskWaiting(view="rows", day=None):
    if view == "tiles":
        # One box for each count, as each leads to a page of its own.
        return {"title": "Waiting", "tiles": [{"title": row["label"], "component": "figures", "wide": True, "bare": True, "opensPage": PAGES[row["id"]], "data": [{**row, "digits": 0}], "options": {"boxes": "plain"}}
                                              for row in deskWaiting("rows", day)]}
    m = Morning(day)
    limits = q("select name, value_m, limit_m from limit_day where day = ?", m.evening)
    over = [x for x in limits if x["value_m"] > x["limit_m"] + 1e-9]
    left = ask("portfolio", "deskMorning", {"view": "open", "day": day})
    old = [x for x in ask("portfolio", "deskHedges", {"view": "early", "day": day, "months": 12})]
    made = ask("portfolio", "deskMorning", {"view": "list", "day": day})
    requests = ask("portfolio", "deskRequests", {"view": "count", "day": day})
    return [
        {"id": "requests", "label": "Requests", "value": requests, "note": "waiting for an answer"},
        {"id": "over", "label": "Limits passed", "value": len(over), "note": f"of {len(limits)}", "flag": bool(over)},
        {"id": "morning", "label": "Morning list", "value": len(made), "note": "names"},
        {"id": "left", "label": "Left open", "value": len(left), "note": "orders, items, differences"},
        {"id": "early", "label": "Hedges ending before the loan", "value": len(old), "note": "within 12 months"},
    ]
