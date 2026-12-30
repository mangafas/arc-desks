import sys

sys.path.insert(0, "../desk/lib")
from bank import *

def deskNames(day=None, days=None, sector=None, state=None, grade=None):
    rows = positions(Morning(day), int(days or 5))
    rows = [row for row in rows if sector in (None, row["sector"]) and state in (None, row["state"] or "Open")
            and grade in (None, row["grade"], str(row["grade"]))]
    return [{**row, "state": row["state"] or "Open", "odd": row["state"], "grade": row["grade"], "gradeName": str(row["grade"])}
            for row in sorted(rows, key=lambda row: -row["net"])]
