"""Distance to default from equity prices, and the Z-score and ratios from the accounts, as metrics/*.json defines them."""
from .common import *

SWINGS = Num("days", "Days of share prices", 252, 60, 1000, 1, help="More days give a calmer measure of the swings")


METRIC = definition("distanceToDefault")
NAMES = {x["id"]: x["name"] for x in METRIC["methods"]}


def _iterative(market, id, f, rate, days):
    """Asset value and volatility solved over and over on a path of equity values (pp. 137-138).

    The path is today's market value moved back by share returns. Market value itself also jumps when shares are issued or a part
    of the company is spun off, and that is not risk."""
    p = market.shares(id, days)
    path = [f["equity"] * t / p[-1][2] for _, _, t in p][::-5][::-1]
    if len(path) < 20:
        raise ValueError(f"fewer than 20 weeks of share prices for {id}")
    a = bohn("assets_from_equity")(path, f["defaultPoint"], rate)
    return a["assetValue"], a["volatility"]


def _simultaneous(market, id, f, rate, days):
    """Asset value and volatility from today's equity value and equity volatility: two equations, two unknowns."""
    s = structural(f, rate)
    return s["assetValue"], s["assetVolatility"]


# How asset value and volatility are found, and the days of share prices each usually takes.
DISTANCE = {"iterative": (_iterative, 504), "simultaneous": (_simultaneous, 252)}
if set(DISTANCE) != set(NAMES):
    raise ValueError("the methods in metrics/distanceToDefault.json are not the methods here")


@defined("distanceToDefault", topic="credit",
         settings=(COMPANY, choice(METRIC, "methods", "method", "Method"), Num("horizon", "Horizon", 1, 1, 5, 1, "years"),
                   Pct("drift", "Asset drift", None, -0.2, 0.3, help="Empty is the risk-free rate plus λRσ, as in the physical PD"),
                   Num("days", "Days of equity returns", None, 100, 1000, 1, help="Empty is 504 for the iterative method and 252 for the two equations"), DAY))
def distance_to_default(ctx, company, method, horizon, drift, days):
    import sys
    from scipy.stats import spearmanr
    m, rate = ctx.market, ctx.market.rate(1)
    grows = lambda volatility: m.rate(horizon) + USUAL_PREMIUM * volatility if drift is None else drift
    far = lambda value, volatility, point: bohn("distance_to_default")(value, volatility, grows(volatility), horizon, defaultPoint=point)["dd"]

    def by(way, id):
        solve, usual = DISTANCE[way]
        f = m.firm(id, days or usual)
        value, volatility = solve(m, id, f, rate, days or usual)
        return f, value, volatility, far(value, volatility, f["defaultPoint"])

    f, value, volatility, dd = by(method, company)
    chosen = next(x for x in METRIC["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']} {chosen['when']}")
    finance_arm(ctx, company)
    second = next(w for w in DISTANCE if w != method)
    try:
        other = by(second, company)[3]
    except ValueError:
        other = None
    rows, left = [], []
    for id, c in m.companies.items():
        try:
            g, v, s, x = by(method, id)
        except ValueError:
            left.append(id)
            continue
        rows.append({"id": id, "name": c["name"], "sector": c["sector"], "dd": x, "spread": m.levels[id], "cushion": v / g["defaultPoint"], "volatility": s, "shareVolatility": g["equityVolatility"]})
    if left:
        ctx.say(f"No share price or no US accounts for {len(left)} of {len(m.companies)} companies: {', '.join(left)}.")
    rows.sort(key=lambda r: r["dd"])
    p = m.shares(company, days or DISTANCE[method][1])
    asset = sys.modules["bslib"].asset_for_equity
    path = [{"id": d, "day": d, "dd": far(asset(f["equity"] * t / p[-1][2], f["defaultPoint"], volatility, rate, 1), volatility, f["defaultPoint"])} for d, _, t in p[::-5][::-1]]
    return {"company": company, "method": method, "horizon": horizon, "drift": grows(volatility), "dd": dd, "otherDd": other, "otherMethod": NAMES[second], "assetValue": value, "volatility": volatility, "defaultPoint": f["defaultPoint"], "currency": f["accounts"]["currency"], "path": path,
            "companies": len(rows), "agreement": float(spearmanr([r["dd"] for r in rows], [r["spread"] for r in rows])[0]), "rows": rows}


# ---------------------------------------------------------------- from the accounts
def month_ends(market, years):
    """The last day of each month for some years back, and this evening."""
    from datetime import date, timedelta
    end = date.fromisoformat(market.evening)
    out, day = [market.evening], end.replace(day=1)
    for _ in range(12 * years):
        day -= timedelta(1)
        out.append(day.isoformat())
        day = day.replace(day=1)
    return out[::-1]


ZSCORE = definition("zScore")
ZONES = {"z1968": (1.81, 2.99), "z1993": (1.23, 2.90), "z1995": (4.35, 5.85)}
Z_PARTS = {"WC_TA": "Working capital / assets", "RE_TA": "Retained earnings / assets", "EBIT_TA": "EBIT / assets", "MVE_TD": "Market equity / liabilities", "BVE_TD": "Book equity / liabilities", "Sales_TA": "Sales / assets"}


def z_ratios(m, id, method):
    a = m.accounts(id)
    gone = [k for k in ("current_assets", "current_liabilities", "retained_earnings", "ebit", "liabilities", "equity", *(("revenue",) if method != "z1995" else ())) if a[k] is None]
    if gone:
        raise ValueError(f"the accounts of {id} give no {', '.join(gone).replace('_', ' ')}")
    A, L = a["assets"], a["liabilities"]
    x = {"WC_TA": (a["current_assets"] - a["current_liabilities"]) / A, "RE_TA": a["retained_earnings"] / A, "EBIT_TA": a["ebit"] / A}
    x |= {"MVE_TD": m.market_caps(id, 10, a["currency"])[-1][1] / L} if method == "z1968" else {"BVE_TD": a["equity"] / L}
    return x | ({"Sales_TA": a["revenue"] / A} if method != "z1995" else {})


def zone(z, method):
    low, high = ZONES[method]
    return "Distress" if z < low else "Safe" if z > high else "Grey"


@defined("zScore", topic="credit", settings=(COMPANY, choice(ZSCORE, "methods", "method", "Version"), Num("years", "Years of history", 5, 1, 9, 1), DAY))
def z_score(ctx, company, method, years):
    from scipy.stats import spearmanr
    m, model, rows, left = ctx.market, bohn("z_score"), [], []
    chosen = next(x for x in ZSCORE["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']}")
    finance_arm(ctx, company)
    x = z_ratios(m, company, method)
    r = model(method, x)
    for id, c in m.companies.items():
        try:
            g = z_ratios(m, id, method)
        except ValueError:
            left.append(id)
            continue
        z = model(method, g)["score"]
        rows.append({"id": id, "name": c["name"], "sector": c["sector"], "z": z, "zone": zone(z, method), "spread": m.levels[id], "equity": g.get("MVE_TD", g.get("BVE_TD")), **g})
    if left:
        ctx.say(f"Inputs missing for {len(left)} of {len(m.companies)} companies: {', '.join(left)}.")
    rows.sort(key=lambda r: r["z"])
    sector = m.companies[company]["sector"]
    peers = [r for r in rows if r["sector"] == sector]
    path, seen, filed = [], {}, filings(m)
    for d in month_ends(m, years):
        try:
            path.append({"id": d, "day": d, "z": model(method, z_ratios(Evening(m, d, filed, seen), company, method))["score"]})
        except ValueError:
            continue
    low, high = ZONES[method]
    return {"company": company, "method": method, "z": r["score"], "zone": zone(r["score"], method), "low": low, "high": high, "at": m.accounts(company)["at"], "ratios": x, "sector": sector, "peers": len(peers),
            "rank": 1 + [p["id"] for p in peers].index(company), "sectorMedian": median(p["z"] for p in peers), "agreement": float(spearmanr([r["z"] for r in rows], [r["spread"] for r in rows])[0]),
            "parts": [{"id": k, "part": Z_PARTS[k], "points": v} for k, v in r["parts"].items()] + ([{"id": "constant", "part": "Constant", "points": 3.25}] if method == "z1995" else []), "path": path, "rows": rows}


RATIOS = definition("financialRatios")
RATIO_NAMES = {x["id"]: x["name"] for x in RATIOS["methods"]}


def ratios_of(a):
    """The ratios of one set of accounts, percentages as percentages. What a filer does not report is None, never nought."""
    over = lambda x, y, k=1: k * x / y if x is not None and y is not None and y > 0 else None
    less = lambda x, y: x - y if x is not None and y is not None else None
    ebitda = less(a["ebit"], -a["depreciation"]) if a["depreciation"] is not None else None
    fcf = less(a["operating_cash_flow"], a["capital_spending"])
    return {"ebitda": ebitda, "fcf": fcf, "leverage": over(a["debt"], ebitda), "netLeverage": over(less(a["debt"], a["cash"]), ebitda), "coverage": over(ebitda, a["interest"]), "ebitCoverage": over(a["ebit"], a["interest"]),
            "fcfToDebt": over(fcf, a["debt"], 100), "margin": over(ebitda, a["revenue"], 100), "liabilities": over(a["liabilities"], a["assets"], 100), "currentRatio": over(a["current_assets"], a["current_liabilities"])}


STATEMENT = {"revenue": "Revenue", "ebitda": "EBITDA", "ebit": "EBIT", "interest": "Interest", "operating_cash_flow": "Cash from operations", "capital_spending": "Capex", "fcf": "FCF", "debt": "Debt", "cash": "Cash"}


@defined("financialRatios", topic="credit", settings=(COMPANY, choice(RATIOS, "methods", "ratio", "Ratio"), Num("years", "Years of history", 5, 1, 9, 1), DAY))
def financial_ratios(ctx, company, ratio, years):
    m, rows, left = ctx.market, [], []
    a = m.accounts(company)
    mine = ratios_of(a)
    chosen = next(x for x in RATIOS["methods"] if x["id"] == ratio)
    ctx.say(f"{chosen['name']}: {chosen['how']}")
    finance_arm(ctx, company)
    for id, c in m.companies.items():
        try:
            b = m.accounts(id)
        except ValueError:
            left.append(id)
            continue
        rows.append({"id": id, "name": c["name"], "sector": c["sector"], "spread": m.levels.get(id), "at": b["at"], **ratios_of(b)})
    if left:
        ctx.say(f"No SEC filings for {len(left)} of {len(m.companies)} companies: {', '.join(left)}.")
    sector = m.companies[company]["sector"]
    peers = [r for r in rows if r["sector"] == sector]
    values = lambda rows, k: [r[k] for r in rows if r[k] is not None]
    known = values(rows, ratio)
    low, high = np.percentile(known, [2, 98])
    dots = [r | {"value": r[ratio]} for r in rows if r[ratio] is not None and low <= r[ratio] <= high]
    if len(dots) < len(known):
        ctx.say(f"The chart against CDS leaves out the {len(known) - len(dots)} most extreme ratios. The table has them.")
    seen, filed, path, statement = {}, filings(m), [], {}
    for d in month_ends(m, years):
        try:
            b = Evening(m, d, filed, seen).accounts(company)
        except ValueError:
            continue
        r = ratios_of(b)
        if r[ratio] is not None:
            path.append({"id": d, "day": d, "ratio": RATIO_NAMES[ratio], "value": r[ratio]})
        if b["at"] == a["at"] or b["form"][:2] in ("10", "20", "40") and b["form"][:4] != "10-Q":
            statement[b["at"]] = {"id": b["at"], "period": ("LTM to " if b["form"] == "10-Q" else "Year to ") + b["at"]} | {k: {**b, **r}[k] for k in STATEMENT}
    return {"company": company, "ratio": ratio, "currency": a["currency"], "at": a["at"], "knownOn": a["knownOn"], "sector": sector, **mine, "medians": {k: median(v) if (v := values(peers, k)) else None for k in RATIO_NAMES},
            "path": path, "peers": [{"id": r["id"], "name": r["name"], "value": r[ratio]} for r in peers if r[ratio] is not None], "dots": dots, "statement": [statement[k] for k in sorted(statement, reverse=True)], "rows": rows}
