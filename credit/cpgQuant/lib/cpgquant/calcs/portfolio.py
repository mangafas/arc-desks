"""Concentration of the loan book and what it earns, as metrics/concentration.json and riskAdjustedReturn.json define them."""
from .bank import *
from .bank import by_sector, positions
from .capital import ASSET_CORRELATION, CONFIDENCE, Portfolio, capital_of


CONCENTRATION = definition("concentration")
BASES = {x["id"]: x["name"] for x in CONCENTRATION["measures"]}
LIMITED = {"net": "Net exposure", "drawn": "Drawn", "value of one basis point": "CS01"}


@defined("concentration", topic="loss", basis="bank",
         settings=(Choice("by", "By", "obligor", [("obligor", "Obligor"), ("sector", "Sector")]), choice(CONCENTRATION, "measures", "base", "Share of"), CONFIDENCE, PD_METHOD, MEASURE, BANK_LGD, BANK_CCF, RECOVERY.but(label="CDS recovery rate"), BANK_DAY))
def concentration(ctx, by, base, confidence, pdMethod, measure, lgd, ccf, recovery):
    rows = positions(ctx, pdMethod, measure, lgd, ccf, recovery)
    p = Portfolio(rows)
    exact = p.exact(confidence)
    given = dict(zip((r["id"] for r in p.rows), map(float, capital_of(p, exact))))
    for r in rows:
        r["capital"] = given.get(r["id"], 0.0)
    total = {k: sum(r[k] for r in rows) for k in BASES}
    for r in rows:
        r.update(eadShare=r["ead"] / total["ead"], capitalShare=r["capital"] / total["capital"])
        r["ratio"] = r["capitalShare"] / r["eadShare"] if r["ead"] else None
    parts = [{"id": r["id"], "name": r["name"], "share": r[base] / total[base]} for r in rows] if by == "obligor" else [{"id": s["id"], "name": s["id"], "share": s[base] / total[base]} for s in by_sector(rows, base)]
    parts = sorted((x for x in parts if x["share"] > 0), key=lambda x: -x["share"])
    run_up = np.cumsum([x["share"] for x in parts])
    hhi = sum(x["share"] ** 2 for x in parts)
    names = {r["id"]: r["name"] for r in rows}
    limits = [{"id": f"{x['name']} {x['measure']}", "obligor": x["name"], "name": names.get(x["name"], x["name"]) + (f", {LIMITED[x['measure']].lower()}" if x["measure"] == "drawn" else ""), "scope": {"company": "Obligor"}.get(x["scope"], x["scope"].capitalize()), "measure": LIMITED[x["measure"]], "value": x["value_m"], "limit": x["limit_m"], "used": x["value_m"] / x["limit_m"], "daysOver": x["days_over"]}
              for x in ctx.book.data.rows("select * from limit_day where day = ? and limit_m > 0", ctx.book.evening)]
    return {"by": by, "baseName": BASES[base], "hhi": hhi, "effective": 1 / hhi, "count": len(parts), "top10": float(run_up[:10][-1]), "half": int(np.searchsorted(run_up, 0.5) + 1), "capital": exact["var"] - p.el, "granularity": exact["var"] - p.vasicek(confidence)["var"],
            "over": sum(x["used"] > 1 for x in limits), "close": sum(x["used"] > 0.9 for x in limits), "shares": parts, "cumulative": [{"id": str(i + 1), "rank": i + 1, "share": float(v)} for i, v in enumerate(run_up)], "limits": sorted(limits, key=lambda x: -x["used"]), "rows": rows}


RETURNS = definition("riskAdjustedReturn")
EARNED = """select d.company, sum((d.drawn_m * l.margin_bp + d.undrawn_m * coalesce(l.fee_bp, 0)) * (1 - d.sold_open_m / d.committed_m)) / 1e4 as income
    from loan_day d join loan l using(loan) where d.day = ? and d.committed_m > 0 group by 1"""
PREMIUM = "select x.company, sum(x.notional_m * h.traded_spread_bp) / 1e4 as cost from hedge_day x join hedge h using(hedge) where x.day = ? group by 1"


def _optimised(rows, correlation, lgd, cap):
    """Weights with the lowest UL for today's net spread, on the EAD before CDS."""
    rows = [r for r in rows if r["ead"] > 0]
    ead, whole = np.array([r["ead"] for r in rows]), sum(r["ead"] for r in rows)
    pd = np.array([r["pd"] for r in rows])
    from ..losses import basel_correlation
    rho = basel_correlation(pd) if correlation is None else np.full(len(rows), correlation)
    p = Portfolio.__new__(Portfolio)
    p.rows, p.loss, p.pd, p.rho = rows, np.ones(len(rows)), pd, rho
    z = np.linspace(-9, 9, 721)
    w = np.exp(-z * z / 2)
    w /= w.sum()
    q = p.given(z)
    joint = (q * w[:, None]).T @ q
    sd = np.sqrt(pd * (1 - pd))
    r = bohn("improve_portfolio")([{"name": x["id"], "weight": e / whole, "expectedSpread": x["income"] / e - x["pd"] * lgd, "unexpectedLoss": lgd * s} for x, e, s in zip(rows, ead, sd)], np.divide(joint - np.outer(pd, pd), np.outer(sd, sd), out=np.eye(len(rows)), where=np.outer(sd, sd) > 0).tolist(), cap)
    return None if isinstance(r["efficient"], str) else r


@defined("riskAdjustedReturn", topic="loss", basis="bank",
         settings=(Pct("hurdle", "Hurdle rate", 0.1, 0, 0.3, 0.005), CONFIDENCE, ASSET_CORRELATION, PD_METHOD, MEASURE, BANK_LGD, BANK_CCF, RECOVERY.but(label="CDS recovery rate"), Pct("maxWeight", "Largest optimised weight", 0.03, 0.011, 0.2, 0.001), BANK_DAY))
def risk_adjusted_return(ctx, hurdle, confidence, correlation, pdMethod, measure, lgd, ccf, recovery, maxWeight):
    rows = positions(ctx, pdMethod, measure, lgd, ccf, recovery)
    p = Portfolio(rows, correlation)
    exact = p.exact(confidence)
    capital, risk = (dict(zip((r["id"] for r in p.rows), map(float, v))) for v in (capital_of(p, exact), p.volatility[1]))
    evening, free = ctx.book.evening, ctx.market.rate(1)
    income, cost = ({x["company"]: x[k] for x in ctx.book.data.rows(q, evening)} for q, k in ((EARNED, "income"), (PREMIUM, "cost")))
    for r in rows:
        r.update(income=income.get(r["id"], 0.0), cdsCost=cost.get(r["id"], 0.0), expectedLoss=r["pd"] * r["loss"], capital=capital.get(r["id"], 0.0))
    best = _optimised(rows, correlation, lgd, maxWeight)
    weights = {h["name"]: h for h in best["holdings"]} if best else {}
    if not best:
        ctx.say(f"No weights under a cap of {maxWeight:.1%} earn today's net spread, so none are optimised. Raise the cap.")

    def measures(net, c, ul):
        return {"net": net, "sva": net - (hurdle - free) * c, "vasicek": net / c if c else None, "raroc": net / c + free if c else None, "sharpe": net / ul if ul else None}
    for r in rows:
        e, h = r["ead"], weights.get(r["id"])
        r.update(measures(r["income"] - r["cdsCost"] - r["expectedLoss"], r["capital"], risk.get(r["id"])))
        r.update({"ecRate": r["capital"] / e, "netSpread": 1e4 * r["net"] / e, "loanSpread": 1e4 * r["income"] / e} if e else dict.fromkeys(("ecRate", "netSpread", "loanSpread")))
        r["cost"] = 1e4 * (r["cdsCost"] + r["expectedLoss"] + (hurdle - free) * r["capital"]) / e if e else None
        r["shortfall"] = r["loanSpread"] - r["spread"] if e else None
        r.update(weight=h and h["weight"], optimised=h and h["efficientWeight"], change=h and h["efficientWeight"] - h["weight"])
    s = lambda k: sum(r[k] for r in rows)
    whole = measures(s("income") - s("cdsCost") - s("expectedLoss"), s("capital"), exact["ul"])
    costs = [{"label": "CDS cost", "value": s("cdsCost")}, {"label": "EL", "value": s("expectedLoss")}, {"label": "Cost of EC above risk-free", "value": (hurdle - free) * s("capital")}]
    needed = sum(x["value"] for x in costs)
    steps = [*costs, {"label": "Break-even income", "value": needed, "total": True}, {"label": "SVA", "value": s("income") - needed}, {"label": "Loan income", "value": s("income"), "total": True}]
    return {**whole, "hurdle": hurdle, "riskFree": free, "above": sum((r["raroc"] or -1) > hurdle for r in rows), "count": len(p.rows), "saved": 1 - best["efficient"]["unexpectedLoss"] / best["unexpectedLoss"] if best else None, "steps": steps, "sectors": by_sector(rows, "sva"), "rows": rows}
