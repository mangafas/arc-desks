import sys

sys.path.insert(0, "../desk/lib")
from bank import *

ASKS = [("Default risk", "Probability of default", "calcPd"), ("Default risk", "Evaluated CDS spread", "calcSpread"),
        ("Hedging", "Hedge ratio", "calcHedge")]


def deskName(company=None, view="facts", day=None, days=None):
    m = Morning(day)
    rows = positions(m, int(days or 5))
    company = company or max(rows, key=lambda row: row["net"])["id"]
    row = next((row for row in rows if row["id"] == company), None)
    if row is None:
        raise ValueError(f"no borrower {company}")
    if view == "facts":
        past = q("select net_m from position_day where company = ? and day <= ? order by day", company, m.evening)
        middle = sorted(one["mark"] for one in rows if one["sector"] == row["sector"] and one["mark"])
        middle = middle[len(middle) // 2]
        return [
            {"id": "net", "label": "Net exposure", "value": row["net"], "unit": "$m", "digits": 0, "flag": row["over"],
             "note": f"limit {row['limit']:,.0f}" if row["limit"] else "no limit set", "trail": [r(p["net_m"]) for p in past][-130::5]},
            {"id": "drawn", "label": "Drawn", "value": row["drawn"], "unit": "$m", "digits": 0, "note": f"of {row['committed']:,.0f} committed"},
            {"id": "protection", "label": "Protection", "value": row["protection"], "unit": "$m", "digits": 0,
             "note": f"{100 * row['protection'] / row['committed']:.0f}% of commitments" if row["committed"] else "nothing lent"},
            {"id": "spread", "label": "CDS spread", "value": row["mark"], "unit": "bp", "digits": 0,
             "note": f"{middle:,.0f} in the middle of its sector", "help": "The desk's mark, five years"},
            {"id": "grade", "label": "Internal grade", "value": str(row["grade"]),
             "note": f"{row['agency']} {row['rating']}, stated {long_day(row['ratedOn'])}" if row["rating"] else "no agency rating in a filing"},
        ]
    if view == "exposure":
        found = {p["day"]: p for p in q("select day, net_m, limit_m from position_day where company = ? and day <= ?", company, m.evening)}
        return [{"id": f"{at} {label}", "day": at, "series": label, "value": r(found[at][key])}
                for at in weekly(found) for key, label in (("net_m", "Net exposure"), ("limit_m", "Limit"))]
    if view == "spread":
        desk = {p["day"]: p["desk_spread_bp"] for p in q("select * from mark_day where company = ? and day <= ?", company, m.evening)}
        market = {p["day"]: p["spread_bp"] if p["kind"] == "traded" else None
                  for p in q("select * from spread_day where company = ? and day <= ?", company, m.evening)}
        return [{"id": f"{at} {label}", "day": at, "series": label, "value": r(of.get(at), 1)} for at in sorted(desk)
                for of, label in ((desk, "Desk mark"), (market, "Traded that day"))]
    if view == "alike":
        near = [other for other in rows if other["sector"] == row["sector"] and other["id"] != company and other["mark"]]
        return sorted(near, key=lambda other: abs(other["mark"] - (row["mark"] or 0)))[:6]
    if view == "asks":
        return [{"id": page, "topic": topic, "ask": name, "page": page} for topic, name, page in ASKS]
    if view == "askLine":
        # One row, as each column of a table can lead to a page of its own.
        return [{"id": company, "company": company, "day": m.asked, **{page: name for _, name, page in ASKS}}]
    if view == "loans":
        basis = {}
        for b in q("select * from loan_basis where company = ?", company):
            basis.setdefault(b["loan"], {})[b["field"]] = b["label"]
        fields = sorted({field for by in basis.values() for field in by})
        found = q("""select l.*, d.committed_m, d.drawn_m, d.undrawn_m, d.sold_open_m,
                     (select ends_on from loan_term t where t.loan = l.loan and t.from_on < ? order by from_on desc limit 1) ends
                     from loan_day d join loan l using(loan) where d.day = ? and d.company = ? order by d.committed_m desc""",
                  m.before, m.evening, company)
        return [{"id": x["loan"], "loan": x["loan"], "kind": x["kind"], "ends": x["ends"] or x["ends_on"], "committed": r(x["committed_m"]),
                 "drawn": r(x["drawn_m"]), "selling": r(x["sold_open_m"]), "secured": "Yes" if x["secured"] else "No",
                 "margin": x["margin_bp"], "fee": x["fee_bp"],
                 "basis": ", ".join(f"{field} {basis.get(x['loan'], {}).get(field)}" for field in fields if basis.get(x["loan"], {}).get(field))}
                for x in found if x["committed_m"]]
    if view == "hedges":
        return [{"id": x["hedge"], "hedge": x["hedge"], "notional": r(x["notional_m"]), "bought": x["bought_on"], "ends": x["end_date"],
                 "paid": x["traded_spread_bp"], "mark": r(x["spread_bp"], 1), "value": r(x["value_m"]), "why": x["why"]}
                for x in q("""select h.*, d.notional_m now, d.spread_bp, d.value_m from hedge_day d join hedge h using(hedge)
                              where d.day = ? and d.company = ? order by h.end_date""", m.evening, company)]
    if view == "history":
        events = [("Company news", x["known_on"], sentence(x["kinds"]), (x["says"] or "")[:260].rsplit(" ", 1)[0] + "…" if len(x["says"] or "") > 260 else x["says"] or "") for x in
                  q("select * from announcement where company = ? and known_on < ?", company, m.before)]
        events += [("Rating", x["known_on"], f"{x['agency']} {x['rating'] or ''} {x['outlook'] or ''}".strip(), sentence(x["what"])) for x in
                   q("select * from rating where company = ? and known_on < ? and what <> 'standing'", company, m.before)]
        events += [("Decision", x["at"][:10], sentence(x["choice"]), x["why"]) for x in
                   q("select * from decision where company = ? and at < ? and moment <> 'morning'", company, m.before)]
        events += [("Limit", x["sent_at"][:10], f"Over by {x['over_m']:g}", x["answer"]) for x in
                   q("select * from limit_notice where name = ? and sent_at < ?", company, m.before)]
        events += [("Deal", x["known_on"], f"{x['kind']} {x['other']}", x["words"]) for x in
                   q("select * from deal where company = ? and known_on < ?", company, m.before)]
        events.sort(key=lambda event: event[1])
        return [{"id": f"{at} {i}", "date": at, "kind": kind, "title": title or kind, "note": note or "", "now": m.evening}
                for i, (kind, at, title, note) in enumerate(events)]
    if view == "notes":
        return [{"id": f"n{x['note']}", "at": x["at"], "kind": sentence(x["kind"]), "by": role(x["by"]), "words": x["words"]}
                for x in q("select * from note where company = ? and at < ? order by at desc limit 40", company, m.before)]
    raise ValueError(f"no view {view}")
