import sys

sys.path.insert(0, "../desk/lib")
from bank import *

def drawn(evening, weak, others, full, more=()):
    rows = []
    for x in q("""select p.*, c.name, c.sector, l.limit_m drawn_limit from position_day p join company c using(company)
                  left join limit_day l on l.day = p.day and l.scope = 'company' and l.name = p.company and l.measure = 'drawn' where p.day = ?""", evening):
        share = full if x["grade"] >= weak or x["company"] in more else others
        after = x["drawn_m"] + share * x["undrawn_m"]
        rows.append({**x, "share": share, "after": after, "passes": bool(x["drawn_limit"] and after > x["drawn_limit"] + 1e-9)})
    return rows


def deskStress(view="formula", day=None, weak=None, others=None, full=None, **more):
    m = Morning(day)
    weak, others, full = int(weak or 7), float(0.25 if others is None else others), float(1 if full is None else full)
    if "try" in more:
        base = {"weak": weak, "others": others, "full": full}
        return {name: [r(sum(x["after"] for x in drawn(m.evening, **{**base, name: int(value) if name == "weak" else value})), 0) for value in values]
                for name, values in more["try"].items() if name in base}
    rows = drawn(m.evening, weak, others, full)
    total = lambda key, some=rows: sum(x[key] for x in some)
    low = [x for x in rows if x["grade"] >= weak]
    high = [x for x in rows if x["grade"] < weak]
    tests = []
    for x in q("select * from stress_run where made_at < ? order by run", m.before):
        # The sixth run says itself that Stellantis was taken as weak.
        extra = ("STLA",) if "Stellantis" in x["question"] else ()
        ours = drawn(x["as_of"], weak, others, full, extra)
        tests.append({"id": str(x["run"]), "day": x["as_of"], "recorded": x["drawn_after_m"], "ours": r(sum(y["after"] for y in ours), 0), "passedThen": x["limits_passed"], "passedOurs": sum(y["passes"] for y in ours)})
    if view == "formula":
        worst = max((abs(t["ours"] / t["recorded"] - 1) for t in tests), default=None)
        return {
            "result": {"label": "Drawn after", "value": r(total("after")), "unit": "$m", "digits": 0},
            "terms": [
                {"id": "now", "symbol": "drawn now", "op": "=", "value": r(total("drawn_m")), "unit": "$m", "digits": 0, "means": "Lent and not repaid on the evening before."},
                {"id": "full", "symbol": "w", "op": "+", "value": 100 * full, "unit": "%", "digits": 0, "means": f"Share of what is undrawn that borrowers of internal grade {weak} and worse take. 1 is the best grade, 10 the worst."},
                {"id": "low", "symbol": "undrawn, weak", "op": "×", "value": r(total("undrawn_m", low)), "unit": "$m", "digits": 0, "means": f"Promised to those {len(low)} borrowers and not drawn."},
                {"id": "others", "symbol": "s", "op": "+", "value": 100 * others, "unit": "%", "digits": 0, "means": "Share that every other borrower takes."},
                {"id": "high", "symbol": "undrawn, others", "op": "×", "value": r(total("undrawn_m", high)), "unit": "$m", "digits": 0, "means": f"Promised to the other {len(high)} borrowers and not drawn."},
            ],
            "test": (f"Within {100 * worst:.1f}% of the {len(tests)} runs the bank recorded." if worst is not None and worst >= 0.0005 else f"The same as the {len(tests)} runs the bank recorded." if worst is not None else "Not yet: no recorded run before this morning."),
            "assumes": ["All draw on the same day. No run on credit lines happened in the period, so the shares are a choice and not an estimate.",
                        "A commitment counts in full towards net limits already, so only limits on drawn amounts can be passed."]}
    if view == "sectors":
        found = {}
        for x in rows:
            at = found.setdefault(x["sector"], [0, 0])
            at[0] += x["drawn_m"]
            at[1] += x["after"] - x["drawn_m"]
        return [{"id": name, "sector": name, "now": r(at[0]), "added": r(at[1]), "after": r(sum(at))} for name, at in sorted(found.items(), key=lambda x: -sum(x[1]))]
    if view == "grades":
        found = {}
        for x in rows:
            found[x["grade"]] = found.get(x["grade"], 0) + x["undrawn_m"]
        return [{"id": str(grade), "grade": str(grade), "undrawn": r(value), "side": "Weak" if grade >= weak else "Others"} for grade, value in sorted(found.items())]
    if view == "test":
        return [{"id": f"{t['id']} {label}", "day": t["day"], "series": label, "value": t[key]} for t in tests for key, label in (("recorded", "Recorded"), ("ours", "Worked out here"))]
    if view == "limits":
        return [{"id": f"{t['id']} {label}", "day": t["day"], "series": label, "value": t[key]} for t in tests for key, label in (("passedThen", "Recorded"), ("passedOurs", "Worked out here"))]
    if view == "range":
        # Both sides of what the bank uses, for the reader to compare.
        steps = (0, 0.1, 0.25, 0.4, 0.5, 0.75, 1)
        return [{"id": f"{grade} {share}", "others": f"{100 * share:.0f}%", "weak": f"Grade {grade} and worse", "after": r(sum(x["after"] for x in drawn(m.evening, grade, share, full)), 0)} for grade in (5, 6, 7, 8, 9) for share in steps]
    if view == "history":
        days = weekly([x["day"] for x in q("select day from portfolio_day where day <= ?", m.evening)])[::-4][::-1]
        return [{"id": f"{at} {label}", "day": at, "series": label, "value": r(value)} for at in days for some in [drawn(at, weak, others, full)]
                for label, value in (("Drawn after", sum(x["after"] for x in some)), ("Drawn", sum(x["drawn_m"] for x in some)))]
    raise ValueError(f"no view {view}")
