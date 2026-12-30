"""The evaluated CDS spread with its fit and its test, as metrics/evaluatedSpread.json defines it. The model is evaluator.py."""
from ..evaluator import AGES, INPUTS, PENALTY, WIDE, Evaluator, age_of, held, ridge, spans
from .common import *
from .spreads import INDEXES

EVALUATED = definition("evaluatedSpread")
BENCHMARKS = {x["id"]: x["name"] for x in EVALUATED["benchmarks"]}
PENALTIES = (10000, 3000, 1000, 300, 100, 0)
ERRORS = {"model": "Evaluated", "fill": BENCHMARKS["fill"], "last": BENCHMARKS["last"]}


def silences(tape):
    """For every company and evening from its first trade on, the trading days since its last trade."""
    out = []
    for k in range(len(tape.names)):
        t = np.flatnonzero(tape.traded[:, k])
        if len(t):
            j = np.arange(t[0], len(tape.days))
            out.append(j - t[np.searchsorted(t, j, side="right") - 1])
    return np.concatenate(out)


def tenths(x, y):
    """The average of x and of y in ten groups of equal size, from the lowest x to the highest."""
    return [(float(x[i].mean()), float(y[i].mean())) for i in np.array_split(np.argsort(x, kind="stable"), 10)]


@defined("evaluatedSpread", topic="market",
         settings=(COMPANY, Pct("confidence", "Range holds", 0.8, 0.5, 0.95, 0.05), Num("penalty", "Ridge penalty (λ)", PENALTY, 0, 10000, 100, help="A higher one pulls every coefficient towards zero"), YEARS_BACK.but(label="History", start=60, unit="trading days", help=None), DAY))
def evaluated_spread(ctx, company, confidence, penalty, days):
    m = ctx.market
    model = Evaluator(m, penalty)
    tape, fits, tests, longest = model.tape, model.fits, model.tests, model.longest()
    end = len(tape.days) - 1
    beta, wide = fits[tape.days[end][:7]], spans(tests, confidence)
    now, stored = model.on(confidence=confidence), m.levels
    silent = [m.companies[id]["name"] for id in tape.col if id not in now]
    rows = [{"id": id, "name": m.companies[id]["name"], "sector": m.companies[id]["sector"], **{n: r[n] for n in ("lastTraded", "age", "last")}, "fill": stored[id], "spread": r["spread"], "apart": r["spread"] - stored[id], "low": r["low"], "high": r["high"]} for id, r in now.items()]
    if silent:
        ctx.say(f"Not traded yet, so not evaluated: {', '.join(silent)}.")
    if old := [r["name"] for r in rows if r["age"] > longest]:
        ctx.say(f"No range for {', '.join(old)}: too few tested trades came after more than {longest} days of silence.")
    own = next((r for r in rows if r["id"] == company), None)
    if own is None:
        raise ValueError(f"{m.companies[company]['name']} had not traded by {m.evening}")
    k = tape.col[company]
    if np.isnan(tape.share[end, k]):
        ctx.say(f"{own['name']} has no share price here, so its share input is zero.")

    moved = now[company]["moves"]
    parts = moved * beta
    total = float(parts.sum())
    each = (own["spread"] - own["last"]) / total if abs(total) > 1e-12 else own["last"]  # basis points for each unit of log change, so that the steps add up
    coefficients = [{"id": n, "input": label, "coefficient": float(beta[i]), "move": math.expm1(moved[i]), "push": float(parts[i] * each)} for i, (n, label) in enumerate(INPUTS.items())]
    steps = [{"label": "Last trade", "value": own["last"], "total": True}, *({"label": c["input"], "value": c["push"]} for c in coefficients), {"label": "Evaluated", "value": own["spread"], "total": True}]

    history = dict(m.spreads(company))
    path = [r | {"fill": history[r["day"]]} for r in model.history(company, tape.days[max(0, end + 1 - days)])]

    size = {n: np.abs(tests[n]) for n in ERRORS}
    inside, ages = held(tests, confidence), np.array([age_of(d) for d in tests["age"]])
    average = lambda pick: {n: float(v[pick].mean()) for n, v in size.items()}
    by_age = []
    for i, (_, _, label) in enumerate(AGES):
        pick = ages == i
        if pick.any():
            seen, s = inside[pick & ~np.isnan(inside)], wide[i]
            by_age.append({"id": label, "age": label, "trades": int(pick.sum()), **average(pick), "held": float(seen.mean()) if len(seen) else None, "low": s and s[0], "high": s and s[1], "middle": float(np.median(tests["model"][pick]))})
    months = [{"id": x, "month": x, **average(tests["month"] == x)} for x in sorted(set(tests["month"]))]
    whole = average(np.ones(len(ages), bool))

    _, _, b, x, y, _ = model.pairs
    month = tape.days[end][:7]
    past = b < tape.days.index(min(d for d in tape.days if d[:7] == month))
    each_input = lambda at, of: [{"id": f"{at} {n}", "input": label, "coefficient": float(of[i])} for i, (n, label) in enumerate(INPUTS.items())]
    refits = [r | {"month": t} for t, of in fits.items() for r in each_input(t, of)]
    trace = [r | {"penalty": f"{p:,}"} for p in PENALTIES for r in each_input(p, ridge(x[past], y[past], p))]
    inputs = [{"id": f"{n} {j}", "input": label, "move": u, "change": v} for i, (n, label) in enumerate(INPUTS.items()) for j, (u, v) in enumerate(tenths(x[:, i], y))]
    came = tenths(tests["expected"], tests["last"])
    fit = [{"id": f"{s} {j}", "series": s, "expected": u, "actual": v} for s, line in (("Test trades", came), ("Diagonal", [(u, u) for u, _ in came])) for j, (u, v) in enumerate(line)]
    ago = silences(tape)
    silence = [{"id": label, "age": label, "share": float(((ago >= low) & (ago <= high)).mean())} for low, high, label in ((0, 0, "0"), *AGES)]
    named = lambda x: said(f"{x}-01").split(" ", 1)[1]
    rows.sort(key=lambda r: (-r["age"], r["name"]))
    return {**own, "company": company, "confidence": confidence, "penalty": penalty, "month": named(month), "testedFrom": named(months[0]["month"]), "testedTo": named(months[-1]["month"]), "fitted": int(past.sum()), "tested": len(ages), "errors": whole, "cut": whole["model"] / whole["fill"] - 1, "better": sum(r["model"] < r["fill"] for r in months),
            "index": INDEXES["US high yield" if own["last"] > WIDE else "US investment grade"], "steps": steps, "coefficients": coefficients, "path": path, "ages": by_age, "months": months, "silence": silence, "inputs": inputs, "refits": refits, "trace": trace, "fit": fit, "rows": rows}
