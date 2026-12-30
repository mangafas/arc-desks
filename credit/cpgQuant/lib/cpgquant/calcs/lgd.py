"""Loss given default, as metrics/lossGivenDefault.json defines it."""
from .common import *
from .default import METRIC as PD_METRIC, NAMES as PD_METHODS, Obligor

METRIC = definition("lossGivenDefault")
FROM_SPREAD = ("cds", "bonds")  # these PDs assume an LGD already
INDEPENDENT = {"rating": PD_METHODS["rating"], **{k: v for k, v in PD_METHODS.items() if k not in FROM_SPREAD}}
FOUNDATION_IRB, IMPLIED_YEARS = 0.4, 5


def implied(o, method):
    """(LGD, PD) that a CDS spread and a risk-neutral PD from elsewhere leave."""
    pd = o.pd(method, "riskNeutral", IMPLIED_YEARS)
    return (bohn("implied_lgd")(o.spread / 1e4, IMPLIED_YEARS, pd)["lgd"] if pd > 0 else math.inf), pd


def recovery_bases(ctx, company, recovery):
    """One amount of cash back over face, price and the value of the same payments at Treasury yields."""
    end, curve, got = bonds(ctx, company)
    if not got:
        raise ValueError(f"no fund reported a bond of {company} for {said(end)}")
    b = min(got, key=lambda b: (abs(b["years"] - 5), -b["holdings"]))
    times = [b["years"] - k / 2 for k in range(math.ceil(b["years"] * 2 - 1e-9))]
    safe = sum(b["coupon"] / 2 * math.exp(-np.interp(t, *curve) * t) for t in times) + 100 * math.exp(-np.interp(b["years"], *curve) * b["years"]) - b["accrued"]
    base = (("Face", 100.0), ("Market value", b["price"]), ("Treasury", float(safe)))
    return {"bond": f"{b['coupon']:g}% {b['end_date']}", "rows": [{"id": k, "basis": k, "claim": v, "recovery": 100 * recovery / v} for k, v in base]}


@defined("lossGivenDefault", topic="loss",
         settings=(COMPANY, Choice("pdMethod", "PD method", "rating", list(INDEPENDENT.items()), help="For the spread-implied LGD. CDS- and bond-implied PDs assume an LGD already"), Pct("mean", "Mean LGD", 0.6, 0.05, 0.95), Pct("sd", "Standard deviation of LGD", 0.25, 0.01, 0.49), DAY))
def loss_given_default(ctx, company, pdMethod, mean, sd):
    from scipy.stats import beta as law
    firms = {id: Obligor(ctx, id, 0.4, USUAL_PREMIUM) for id in ctx.market.levels}

    def tried(id, method):
        try:
            return implied(firms[id], method)
        except ValueError:
            return None, None
    lgd, pd = tried(company, pdMethod)
    methods = [{"id": "convention", "label": "CDS market convention", "lgd": 0.6}, {"id": "regulatory", "label": "Foundation IRB", "lgd": FOUNDATION_IRB}]
    beyond = []
    for k, name in INDEPENDENT.items():
        v = tried(company, k)[0]
        if v is not None and v <= 1:
            methods.append({"id": k, "label": f"Spread-implied, {name}", "lgd": v})
        elif v is not None:
            beyond.append(name)
    if beyond:
        ctx.say(f"Not drawn, because the spread-implied LGD of {company} is above 100%: {', '.join(beyond)}.")
    rows = [{"id": id, "name": c["name"], "sector": c["sector"], "implied": a, "pd": b, "spread": firms[id].spread} for id, c in ctx.market.companies.items() if id in firms for a, b in [tried(id, pdMethod)] if a is not None and a <= 1]
    of = sum(tried(id, pdMethod)[0] is not None for id in firms)
    ctx.say(f"{INDEPENDENT[pdMethod]}: {len(rows)} of {of} companies with this PD have a spread-implied LGD of 100% or less, and only those are listed.")
    try:
        b = recovery_bases(ctx, company, 1 - mean)
        ctx.say(f"Recovery bases use the {b['bond']} bond.")
    except ValueError as e:
        b = {"bond": None, "rows": []}
        ctx.say(f"No recovery bases: {e}.")
    s = bohn("beta")(mean, sd, quantiles=[0.5, 0.95])
    return {"company": company, "pdMethod": pdMethod, "implied": lgd, "shown": lgd if lgd is not None and lgd <= 1 else None, "pd": pd, "spread": firms[company].spread, "mean": mean, "median": s["quantiles"][0], "q95": s["quantiles"][1], "alpha": s["alpha"], "beta": s["beta"],
            "methods": methods, "bond": b["bond"], "bases": b["rows"], "density": [{"id": f"{x:.2f}", "lgd": x, "density": float(law.pdf(x, s["alpha"], s["beta"]))} for x in (np.arange(1, 50) / 50).tolist()], "rows": sorted(rows, key=lambda r: r["implied"])}
