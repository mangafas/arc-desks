import sys

sys.path.insert(0, "../desk/lib")
from bank import *

def deskSettings(page="overview"):
    first, last = one("select min(day) first, max(day) last from portfolio_day").values()
    after = lambda day: (dt.date.fromisoformat(day) + dt.timedelta(1)).isoformat()
    day = {"id": "day", "label": "As of", "kind": "date", "from": after(first), "to": after(last), "hint": "newest", "category": "Dates",
           "help": "The morning of this day: only what the bank had by the evening before"}
    days = {"id": "days", "label": "Change over", "kind": "number", "unit": "business days", "min": 1, "max": 250, "step": 1, "start": 5, "common": [1, 5, 20, 60], "category": "Dates"}
    close = {"id": "close", "label": "Close from", "kind": "number", "unit": "%", "scale": 100, "min": 0.5, "max": 1, "step": 0.01, "start": 0.9, "common": [0.8, 0.9, 0.95],
             "category": "Limits", "help": "Share of a limit from which it counts as close"}
    scale = {"id": "scale", "label": "Limits at", "kind": "number", "unit": "%", "scale": 100, "min": 0.5, "max": 1.5, "step": 0.01, "start": 1, "common": [0.8, 0.9, 1, 1.1],
             "category": "Limits", "help": "Every limit at this share of what it is, to try another level"}
    months = {"id": "months", "label": "Ends within", "kind": "number", "unit": "months", "min": 1, "max": 60, "step": 1, "start": 12, "common": [3, 6, 12, 24], "category": "Protection"}
    old = {"id": "old", "label": "Old price from", "kind": "number", "unit": "business days", "min": 1, "max": 120, "step": 1, "start": 5, "common": [3, 5, 10, 20], "category": "Prices",
           "help": "Business days since the last public trade"}
    gap = {"id": "gap", "label": "Gap counts from", "kind": "number", "unit": "$m", "digits": 2, "min": 0.01, "max": 1, "step": 0.01, "start": 0.1, "common": [0.05, 0.1, 0.25], "category": "Results"}
    weak = {"id": "weak", "label": "Weak from grade", "kind": "number", "min": 2, "max": 10, "step": 1, "start": 7, "common": [6, 7, 8, 9], "category": "Borrowers",
            "help": "Internal grade, 1 best and 10 worst. 7 is the first below investment grade"}
    full = {"id": "full", "label": "Weak borrowers draw", "kind": "number", "unit": "%", "scale": 100, "min": 0, "max": 1, "step": 0.05, "start": 1, "common": [0.5, 0.75, 1], "category": "Drawing"}
    others = {"id": "others", "label": "Others draw", "kind": "number", "unit": "%", "scale": 100, "min": 0, "max": 1, "step": 0.05, "start": 0.25, "common": [0.1, 0.25, 0.5], "category": "Drawing"}
    pages = {"overview": [day, days, close], "names": [day, days], "name": [day, days], "sectors": [day, days, close], "sector": [day, days, close], "morning": [day, old], "limits": [day, close, scale],
             "hedges": [day, months], "sales": [day], "marks": [day, gap], "pools": [day], "stress": [day, weak, full, others], "day": [day]}
    return pages[page]
