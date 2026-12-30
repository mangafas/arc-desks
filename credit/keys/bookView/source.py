import sys

sys.path.insert(0, "../desk/lib")
from bank import *

def strain(m, then, close, sector):
    """How near the book is to trouble, each with a line of the same weeks as the sizes above it."""
    who, days = names(), {}
    for row in q("select day, company, committed_m, net_m, limit_m, spread_bp from position_day where day <= ?", m.evening):
        if sector in (None, who[row["company"]]["sector"]):
            days.setdefault(row["day"], []).append(row)
    fullest = {}
    for row in q("select day, sector, net_m, limit_m from sector_day where day <= ? and limit_m > 0", m.evening):
        if sector in (None, row["sector"]) and row["net_m"] / row["limit_m"] > fullest.get(row["day"], (None, -1e9))[1]:
            fullest[row["day"]] = (row["sector"], row["net_m"] / row["limit_m"])
    points = weekly(days)[-26:]
    limited = lambda day, share: sum(1 for x in days[day] if x["limit_m"] and x["net_m"] / x["limit_m"] >= share)
    over = lambda day: sum(1 for x in days[day] if x["limit_m"] and x["net_m"] / x["limit_m"] > 1 + 1e-9)
    largest = lambda day: max(days[day], key=lambda x: x["net_m"])

    def spread(day):
        priced = [x for x in days[day] if x["spread_bp"] is not None and x["committed_m"]]
        lent = sum(x["committed_m"] for x in priced)
        return sum(x["committed_m"] * x["spread_bp"] for x in priced) / lent if lent else None

    full, top, wide, wide_then = fullest.get(m.evening), largest(m.evening), spread(m.evening), spread(then)
    return [
        {"id": "over", "label": "Borrowers over limit", "value": over(m.evening), "digits": 0, "flag": over(m.evening) > 0,
         "note": f"{limited(m.evening, close) - over(m.evening)} above {close:.0%} of it", "trail": [over(day) for day in points]},
        {"id": "fullest", "label": "Sector limit used" if sector else "Fullest sector", "value": r(100 * full[1], 1) if full else None, "unit": "%", "digits": 1,
         "flag": bool(full and full[1] > 1 + 1e-9), "note": full[0] if full else "no limit", "help": "Net exposure as a share of the sector's limit",
         "trail": [r(100 * fullest[day][1], 1) if day in fullest else None for day in points]},
        {"id": "largest", "label": "Largest borrower", "value": r(top["net_m"]), "unit": "$m", "digits": 0, "note": who[top["company"]]["name"],
         "help": "The most net exposure to one borrower", "trail": [r(largest(day)["net_m"], 1) for day in points]},
        {"id": "spread", "label": "Average spread", "value": r(wide, 1), "unit": "bp", "digits": 0,
         "note": f"was {wide_then:,.0f} on {long_day(then)}" if wide_then is not None else "", "help": "CDS spread, weighted by commitment",
         "trail": [r(spread(day), 1) for day in points]},
    ]


def bookView(view="figures", day=None, days=None, close=None, sector=None):
    m, days, close = Morning(day), int(days or 5), float(close or 0.9)
    rows = [row for row in positions(m, days) if sector in (None, row["sector"])]
    then = m.back(days)
    if view in ("figures", "size"):
        total = lambda key: sum(row[key] or 0 for row in rows)
        near = [row for row in rows if row["used"] and row["used"] >= close * 100]
        over = [row for row in rows if row["over"]]
        ids = {row["id"] for row in rows}
        trail = {}
        for row in q("select day, company, committed_m, net_m, drawn_m, protection_m from position_day where day <= ?", m.evening):
            if row["company"] in ids:
                at = trail.setdefault(row["day"], [0, 0, 0, 0])
                for i, key in enumerate(("committed_m", "net_m", "drawn_m", "protection_m")):
                    at[i] += row[key]
        points = weekly(trail)[-26:]
        was = trail[then]
        note = lambda i: f"was {was[i]:,.0f} on {long_day(then)}"
        line = lambda i: [r(trail[point][i], 1) for point in points]
        found = [
            {"id": "committed", "label": "Commitments", "value": r(total("committed")), "unit": "$m", "digits": 0,
             "note": note(0), "trail": line(0), "help": "Lent and promised, drawn or not"},
            {"id": "net", "label": "Net exposure", "value": r(total("net")), "unit": "$m", "digits": 0, "note": note(1),
             "trail": line(1), "help": "Commitments less loans being sold, less protection. Limits count this"},
            {"id": "drawn", "label": "Drawn", "value": r(total("drawn")), "unit": "$m", "digits": 0, "note": note(2), "trail": line(2)},
            {"id": "protection", "label": "Protection", "value": r(total("protection")), "unit": "$m", "digits": 0,
             "note": note(3), "trail": line(3), "help": "Credit default swaps bought on borrowers"},
            {"id": "over", "label": "Borrowers over limit", "value": len(over), "note": f"{len(near) - len(over)} above {close:.0%} of it",
             "flag": bool(over), "digits": 0},
        ]
        return found[:4] if view == "size" else found
    if view == "strain":
        return strain(m, then, close, sector)
    if view == "members":
        limit = {row["sector"]: row["limit_m"] for row in q("select sector, limit_m from sector_day where day = ?", m.evening)}
        size = {}
        for row in rows:
            size[row["sector"]] = size.get(row["sector"], 0) + max(row["net"], 0)
        rows = [{**row, "size": max(row["net"], 0), "sectorLimit": limit.get(row["sector"]),
                 "odd": row["state"] if row["state"] != "Repaid" else None} for row in rows if row["net"] > 0]
        return sorted(rows, key=lambda row: (-size[row["sector"]], row["sector"], -row["net"]))
    if view == "trend":
        found = {}
        for row in q("""select p.day, sum(p.committed_m) committed, sum(p.net_m) net from position_day p join company c using(company)
                        where p.day <= ? and (? is null or c.sector = ?) group by 1""", m.evening, sector, sector):
            found[row["day"]] = row
        return [{"id": f"{day} {label}", "day": day, "series": label, "value": r(found[day][key])}
                for day in weekly(found) for key, label in (("net", "Net exposure"), ("committed", "Commitments"))]
    if view == "grades":
        grades = {}
        for row in rows:
            at = grades.setdefault(row["grade"], {"net": 0, "names": 0})
            at["net"] += row["net"]
            at["names"] += row["net"] > 0
        return [{"id": str(grade), "grade": str(grade), "net": r(at["net"]), "names": at["names"]} for grade, at in sorted(grades.items())]
    if view == "changes":
        moved = [row for row in rows if row["netChange"] or (row["spreadWas"] and abs(row["spreadChange"]) / row["spreadWas"] >= 0.05 and row["net"] > 0)]
        key = lambda row: (-abs(row["netChange"] or 0), -abs((row["spreadChange"] or 0) / (row["spreadWas"] or 1)))
        rows = sorted(moved, key=key)[:12]
        return [{**row, "netWas": r(row["net"] - row["netChange"]), "since": then} for row in rows]
    if view == "sectors":
        rows = q("select * from sector_day where day = ?", m.evening)
        was = {row["sector"]: row for row in q("select * from sector_day where day = ?", then)}
        count = q("""select c.sector, sum(p.net_m > p.limit_m) over, sum(p.net_m >= ? * p.limit_m) near,
                     sum(p.net_m * p.spread_bp) / nullif(sum(p.net_m), 0) spread
                     from position_day p join company c using(company) where p.day = ? group by 1""", close, m.evening)
        count = {row["sector"]: row for row in count}
        return sorted(({"id": row["sector"], "label": row["sector"], "sector": row["sector"], "companies": row["companies"],
                 "committed": r(row["committed_m"]), "drawn": r(row["drawn_m"]), "protection": r(row["protection_m"]),
                 "net": r(row["net_m"]), "value": r(row["net_m"]), "limit": row["limit_m"], "before": r(before) if round(before := was[row["sector"]]["net_m"]) != round(row["net_m"]) else None,
                 "used": r(100 * row["net_m"] / row["limit_m"], 1), "over": row["net_m"] > row["limit_m"], "near": close,
                 "netChange": r(row["net_m"] - was[row["sector"]]["net_m"]), "spread": r(count[row["sector"]]["spread"], 0),
                 "namesNear": count[row["sector"]]["near"], "day": m.asked} for row in rows if sector in (None, row["sector"])),
                key=lambda row: -row["used"])
    raise ValueError(f"no view {view}")
