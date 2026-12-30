import sys

sys.path.insert(0, "../desk/lib")
from bank import *

def live(m):
    """Every hedge on the evening, with the last day of the longest loan it stands beside."""
    who = names()
    rows = q("""select h.*, d.notional_m now, d.spread_bp, d.value_m, d.per_bp_m, d.years_left from hedge_day d join hedge h using(hedge) where d.day = ?""", m.evening)
    loans = {}
    for x in q("""select d.company, d.loan, d.committed_m - d.sold_open_m left_m,
                  coalesce((select ends_on from loan_term t where t.loan = d.loan and t.from_on < ? order by from_on desc limit 1), l.ends_on) ends
                  from loan_day d join loan l using(loan) where d.day = ? and d.committed_m > 0""", m.before, m.evening):
        at = loans.setdefault(x["company"], {"ends": "", "committed": 0})
        at["ends"], at["committed"] = max(at["ends"], x["ends"] or ""), at["committed"] + x["left_m"]
    return [{"id": x["hedge"], "hedge": x["hedge"], "company": x["company"], "name": who[x["company"]]["name"], "sector": who[x["company"]]["sector"],
             "notional": r(x["now"]), "bought": x["bought_on"], "ends": x["end_date"], "paid": r(x["traded_spread_bp"], 0), "mark": r(x["spread_bp"], 0),
             "value": r(x["value_m"], 3), "perBp": r(1000 * x["per_bp_m"], 2), "left": r(x["years_left"], 1), "dealer": x["dealer"], "why": x["why"],
             "loanEnds": loans.get(x["company"], {}).get("ends") or None, "lent": r(loans.get(x["company"], {}).get("committed", 0)), "day": m.asked} for x in rows]


def deskHedges(view="figures", day=None, months=None, sector=None):
    m, months = Morning(day), int(months or 12)
    rows = [x for x in live(m) if sector in (None, x["sector"])]
    soon = (dt.date.fromisoformat(m.evening) + dt.timedelta(days=round(30.44 * months))).isoformat()
    if view == "figures":
        month = m.evening[:7]
        result = one("""select sum(h.total_m) total from hedge_day h join company c using(company)
                        where h.day like ? and h.day <= ? and (? is null or c.sector = ?)""", month + "%", m.evening, sector, sector)["total"]
        ending = [x for x in rows if x["ends"] <= soon]
        orphans = [x for x in rows if not x["lent"]]
        return [
            {"id": "notional", "label": "Protection", "value": r(sum(x["notional"] for x in rows)), "unit": "$m", "digits": 0, "note": f"{len(rows)} contracts"},
            {"id": "value", "label": "Value", "value": r(sum(x["value"] for x in rows), 1), "unit": "$m", "digits": 1, "note": "at the desk's marks"},
            {"id": "result", "label": "Hedge P&L, month to date", "value": r(result, 1), "unit": "$m", "digits": 1, "signed": True, "red": False, "note": dt.date.fromisoformat(m.evening).strftime("%B %Y")},
            {"id": "ending", "label": f"Ends within {months} months", "value": r(sum(x["notional"] for x in ending)), "unit": "$m", "digits": 0, "note": f"{len(ending)} contracts"},
            {"id": "orphans", "label": "Protection with no loan", "value": len(orphans), "flag": bool(orphans),
             "note": ", ".join(sorted({x["name"] for x in orphans})[:2]) or "every hedge has one", "help": "The loan has gone and the hedge has not"},
        ]
    if view == "names":
        at = {}
        for x in rows:
            one_name = at.setdefault(x["company"], {"id": x["company"], "name": x["name"], "protection": 0, "lent": x["lent"], "value": 0, "day": m.asked})
            one_name["protection"] += x["notional"]
            one_name["value"] += x["value"]
        found = sorted(at.values(), key=lambda x: -x["protection"])[:15]
        return [{**x, "share": r(100 * x["protection"] / x["lent"], 0) if x["lent"] else None} for x in found]
    if view == "early":
        found = [x for x in rows if x["ends"] <= soon and (x["loanEnds"] is None or x["ends"] < x["loanEnds"])]
        return [{**x, "gap": r((dt.date.fromisoformat(x["loanEnds"]) - dt.date.fromisoformat(x["ends"])).days / 365.25, 1) if x["loanEnds"] else None,
                 "none": not x["lent"]} for x in sorted(found, key=lambda x: x["ends"])]
    if view == "ends":
        years = {}
        for x in rows:
            years[x["ends"][:4]] = years.get(x["ends"][:4], 0) + x["notional"]
        return [{"id": year, "year": year, "notional": r(value)} for year, value in sorted(years.items())]
    if view == "result":
        found = q("""select substr(h.day, 1, 7) month, sum(h.market_m) market, sum(h.time_m + h.premium_m) carry, sum(h.trading_m) trading from hedge_day h
                     join company c using(company) where h.day <= ? and (? is null or c.sector = ?) group by 1""", m.evening, sector, sector)
        return [{"id": f"{x['month']} {label}", "month": month_name(x["month"]), "part": label, "value": r(x[key], 2)} for x in found
                for key, label in (("market", "Spreads"), ("carry", "Premium and time"), ("trading", "Dealing"))]
    if view == "orders":
        who = names()
        return [{"id": f"order {x['trade_order']}", "placed": x["placed_at"][:10], "company": x["company"], "name": who[x["company"]]["name"],
                 "side": "End" if x["side"] == "end" else "Buy", "wanted": x["wanted_m"], "filled": x["filled_m"] if x["closed_on"] and x["closed_on"] < m.before else None,
                 "status": sentence(x["status"]) if x["closed_on"] and x["closed_on"] < m.before else "Open", "words": x["words"], "day": m.asked}
                for x in q("select * from trade_order where placed_at < ? order by placed_at desc", m.before) if sector in (None, who[x["company"]]["sector"])][:20]
    if view == "all":
        return sorted(rows, key=lambda x: (x["name"], x["ends"]))
    raise ValueError(f"no view {view}")
