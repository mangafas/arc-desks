"""Credit spreads: levels, curves and what they are made of. Each metric is defined in metrics/."""
from .. import pricing
from ..desk import cash
from .common import *
from .default import Obligor

SPREAD_METRIC = definition("creditSpread")
SPREADS = {x["id"]: x["name"] for x in SPREAD_METRIC["methods"]}
INDEXES = {"US investment grade": "CDX.NA.IG", "US high yield": "CDX.NA.HY", "Europe": "iTraxx Europe", "Europe Crossover": "iTraxx Crossover", "Emerging markets": "CDX.EM"}
EQUITY_YEARS, BOND_YEARS, FEWEST_BONDS = 5, (3, 7), 5


def equity_implied(o):
    """The 5-year spread that the Black-Scholes-Merton PD of an Obligor asks for."""
    return -1e4 * math.log(1 - (1 - o.recovery) * o.pd("bsm", "riskNeutral", EQUITY_YEARS)) / EQUITY_YEARS


def bond_spreads(ctx, shortest=BOND_YEARS[0], longest=BOND_YEARS[1]):
    """{company: spreads of its bonds in the maturity range}, and the day the funds priced them."""
    end, _, got = bonds(ctx)
    by = {}
    for b in got:
        if shortest <= b["years"] <= longest:
            by.setdefault(b["company"], []).append(b["spread"])
    return end, by


def filtered(path):
    """The Kalman-filtered level of [(day, spread)], with the share of noise in a day's change that fits best."""
    y = np.log([s for _, s in path])
    var = float(np.var(np.diff(y), ddof=1)) or 1e-8

    def fit(share):  # variance of a day's change = step + 2 x noise
        return bohn("kalman")(y[:, None].tolist(), [0], [[1]], [0], [[1]], [[max(share, 1e-6) * var / 2]], [[(1 - share) * var]], [float(y[0])], [[var]])
    share, r = max(((s, fit(s)) for s in (0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95)), key=lambda x: x[1]["logLikelihood"])
    return share, [math.exp(z[0]) for z in r["states"]]


def generic_curves(ctx):
    """Median bond spread by rating class and maturity bucket, as quoted and after the monotonic repair."""
    rate = {k: CLASSES[klass(r["step"])] for k, r in latest_ratings(ctx).items()}
    bucket = lambda y: min((2, 3, 5, 7, 10, 20, 30), key=lambda t: abs(math.log(t / y)))
    quotes = [[rate[b["company"]], bucket(b["years"]), b["spread"]] for b in bonds(ctx)[2] if b["company"] in rate]
    order = [c for c in CLASSES if any(q[0] == c for q in quotes)]
    r = bohn("credit_curve")(quotes, order, FEWEST_BONDS)
    return [{"id": f"{c} {t}", "rating": c, "years": int(t), "spread": r["repaired"][c][t], "quoted": v} for c in order for t, v in r["medians"][c].items() if r["repaired"][c].get(t) is not None]


def _tried(f, *a):
    try:
        return f(*a)
    except ValueError:
        return None


@defined("creditSpread", topic="market",
         settings=(COMPANY, Choice("benchmark", "Benchmark", "sector", [("sector", "Sector median"), *((k, v) for k, v in INDEXES.items())]), Num("change", "Change over", 20, 1, 260, 1, "trading days"), YEARS_BACK.but(label="History", unit="trading days", help=None),
                   Switch("filter", "Kalman filter", False), RECOVERY.but(label="Recovery rate", help="For the equity-implied spread and the decomposition"), PRICE_OF_RISK, WITH_MARKET, DAY))
def credit_spread(ctx, company, benchmark, change, days, filter, recovery, priceOfRisk, correlation):
    m = ctx.market
    c, now, then = m.company(company), m.levels, steps_back(m, change)
    premium = priceOfRisk * correlation
    firms = {id: Obligor(ctx, id, recovery, premium) for id in now}
    try:
        priced, bond = bond_spreads(ctx)
        curves = generic_curves(ctx)
    except ValueError as e:
        priced, bond, curves = None, {}, []
        ctx.say(f"No bond spread: {e}.")
    history, seen = {}, {r["company"]: r["last_traded"] for r in m.rows("select company, last_traded from spread_day where day = ?", m.evening)}
    for r in m.rows("select company, spread_bp from spread_day where day > ? and day <= ?", m.back(252), m.evening):
        history.setdefault(r["company"], []).append(r["spread_bp"])
    rows = [{"id": k, "name": x["name"], "sector": x["sector"], "spread": now[k], "change": now[k] - then[k], "changeShare": now[k] / then[k] - 1, "place": rank(history[k], now[k]), "bond": median(bond[k]) if k in bond else None, "equity": _tried(equity_implied, firms[k]), "lastTraded": seen[k]}
            for k, x in m.companies.items() if k in now and k in then]
    rows.sort(key=lambda r: -r["spread"])
    own = next(r for r in rows if r["id"] == company)
    labels = {"cds": "CDS", "bond": f"Bond, {said(priced)}" if priced else "Bond", "equity": SPREADS["equity"]}
    methods = [{"id": k, "label": labels[k], "spread": own[v]} for k, v in (("cds", "spread"), ("bond", "bond"), ("equity", "equity"))]
    if missing := [labels[x["id"]] for x in methods if x["spread"] is None]:
        ctx.say(f"No spread for {company} by: {'; '.join(missing)}.")
    finance_arm(ctx, company)

    path = m.spreads(company, days)
    peers = [k for k, x in m.companies.items() if x["sector"] == c["sector"]]
    if benchmark == "sector":
        by = {}
        for r in m.rows(f"select day, spread_bp from spread_day where day >= ? and day <= ? and company in ({','.join('?' * len(peers))})", path[0][0], m.evening, *peers):
            by.setdefault(r["day"], []).append(r["spread_bp"])
        against = [(d, median(v)) for d, v in sorted(by.items())]
    else:
        against = m.swap_index(benchmark, days)
    lines = {c["name"]: path, f"{c['sector']} median" if benchmark == "sector" else INDEXES[benchmark]: against}
    if filter:
        noise, level = filtered(path)
        lines["Kalman-filtered"] = [(d, v) for (d, _), v in zip(path, level)]
        ctx.say(f"The filter puts {noise:.0%} of the variance of a day's change down to noise.")

    physical = firms[company].pd("cds", "physical", 5)
    loss = -1e4 * math.log(1 - (1 - recovery) * physical) / 5
    # The CDS leg pays at default and the par spread stops there, so the two parts are shares of the quoted spread.
    whole = -1e4 * math.log(1 - (1 - recovery) * firms[company].pd("cds", "riskNeutral", 5)) / 5
    fair = own["spread"] * loss / whole
    sectors = []
    for s in sorted({x["sector"] for x in rows}):
        of = [x for x in rows if x["sector"] == s]
        sectors.append({"id": s, "sector": s, "companies": len(of), "spread": median(x["spread"] for x in of), "before": median(x["spread"] - x["change"] for x in of)})
    indexes = []
    for k, name in INDEXES.items():
        if v := m.swap_index(k):
            indexes.append({"id": k, "index": name, "spread": v[-1][1], "change": v[-1][1] - v[-1 - change][1] if len(v) > change else None, "day": v[-1][0]})
    return {"company": company, "sector": c["sector"], "spread": own["spread"], "change": change, "changed": own["change"], "place": own["place"], "low": min(history[company]), "high": max(history[company]), "sectorMedian": median(now[k] for k in peers if k in now), "lastTraded": own["lastTraded"],
            "methods": methods, "decomposition": [{"label": "Expected loss", "value": fair}, {"label": "Risk premium", "value": own["spread"] - fair}, {"label": "CDS spread", "value": own["spread"], "total": True}],
            "path": [{"id": f"{d} {name}", "day": d, "series": name, "value": v} for name, p in lines.items() for d, v in p], "curves": curves, "rows": rows, "sectors": sectors, "indexes": indexes}


# ---------------------------------------------------------------- CDS-bond basis
BASIS_METRIC = definition("cdsBondBasis")


def bond_at(b, day, cds, recovery, curve):
    """Clean price of a bond when its issuer's CDS trades at this spread for every maturity. Recovery is a share of face."""
    from ..desk.dates import d, t
    hazard = {"times": [t(d(day), d(b["end_date"]))], "hazards": [pricing.flat_hazard(day, b["end_date"], cds, recovery, curve)]}
    return cash.bond_pv(day, b["end_date"], b["coupon"], 2, "30/360", recovery, curve, hazard)["clean"]


def par_equivalent(b, day, recovery, curve):
    """The CDS spread that prices the bond, or None where none from 1 to 5,000 bp does."""
    from scipy.optimize import brentq
    miss = lambda s: bond_at(b, day, s, recovery, curve) - b["price"]
    return brentq(miss, 1, 5000, xtol=0.01) if miss(1) > 0 > miss(5000) else None


@defined("cdsBondBasis", topic="market",
         settings=(COMPANY, choice(BASIS_METRIC, "methods", "method", "Bond spread"), Num("shortest", "Shortest bond", 3, 1, 10, 0.5, "years"), Num("longest", "Longest bond", 7, 2, 30, 0.5, "years"), RECOVERY.but(label="Recovery rate"), Num("swapSpread", "Swap rate less Treasury yield", 0, -100, 100, 1, "bp", help="Moves the discount curve from Treasuries to SOFR swaps. No free source"), DAY))
def cds_bond_basis(ctx, company, method, shortest, longest, recovery, swapSpread):
    if shortest >= longest:
        raise ValueError("the longest bond must be longer than the shortest")
    m = ctx.market
    end, (ys, rs), got = bonds(ctx)
    level = m.level_on(max(d for d in m.days if d <= end))
    curve = {"tenors": [y for y in ys if y >= 0.25], "zero_rates": [r + swapSpread / 1e4 for y, r in zip(ys, rs) if y >= 0.25]}
    spread = {"zspread": lambda b: b["spread"] - swapSpread, "pecs": lambda b: par_equivalent(b, end, recovery, curve)}
    by = {}
    for b in got:
        if shortest <= b["years"] <= longest and b["company"] in level and (s := spread[method](b)) is not None:
            by.setdefault(b["company"], []).append(s)
    rows = [{"id": k, "name": m.companies[k]["name"], "sector": m.companies[k]["sector"], "cds": level[k], "bond": median(v), "basis": level[k] - median(v), "bonds": len(v)} for k, v in by.items()]
    if not rows:
        raise ValueError("no bonds in that maturity range")
    own, mine = next((r for r in rows if r["id"] == company), None), []
    for b in got:
        if b["company"] == company:
            each = {k: f(b) for k, f in spread.items()}
            mine.append({"id": b["cusip"], "title": f"{b['coupon']:g}% {b['end_date']}", "years": b["years"], "price": b["price"], "fair": bond_at(b, end, level[company], recovery, curve), **each, "basis": level[company] - each[method] if each[method] is not None else None, "holdings": b["holdings"]})
    if not own:
        ctx.say(f"No bond of {m.companies[company]['name']} with {shortest:g} to {longest:g} years left was reported.")
    if any(b["pecs"] is None for b in mine):
        ctx.say("Where no CDS spread prices a bond, its par-equivalent spread is empty.")
    return {"company": company, "name": m.companies[company]["name"], "methodName": next(x["name"] for x in BASIS_METRIC["methods"] if x["id"] == method), "pricesOf": end, "basis": own and own["basis"], "bond": own and own["bond"], "cds": level.get(company),
            "medianBasis": median(r["basis"] for r in rows), "negative": sum(r["basis"] < 0 for r in rows), "bonds": mine, "rows": sorted(rows, key=lambda r: r["basis"])}


# ---------------------------------------------------------------- CDS liquidity
@defined("cdsLiquidity", topic="market",
         settings=(COMPANY, YEARS_BACK.but(label="Period", unit="trading days", help=None), DAY))
def cds_liquidity(ctx, company, days):
    m = ctx.market
    start = m.back(days - 1)
    span = [d for d in m.days if start <= d <= m.evening]
    seen = {}
    for r in m.rows("select trade, company, trade_day, end_date, notional_m, capped, currency, spread_bp, used, why_not_used from swap_trade where trade_day between ? and ? and known_on <= ? and coalesce(later_change, '') not like 'cancelled%' and coalesce(why_not_used, '') not in ('cancelled', 'leg of an index or basket trade', 'repeat of another report') order by trade_day, trade", start, m.evening, m.day):
        seen.setdefault(r["company"], []).append(r)
    rows, dollars = [], lru_cache(maxsize=None)(lambda currency: _tried(m.fx, "USD", currency))
    for id, c in m.companies.items():
        own, by = seen.get(id, []), {}
        for r in own:
            if r["used"]:
                by.setdefault(r["trade_day"], []).append(r["spread_bp"])
        wide = [max(v) - min(v) for v in by.values() if len(v) > 1]
        sizes = [r["notional_m"] * dollars(r["currency"]) for r in own if r["notional_m"] and dollars(r["currency"])]
        rows.append({"id": id, "name": c["name"], "sector": c["sector"], "spread": m.levels.get(id), "frequency": len({r["trade_day"] for r in own} & set(span)) / len(span), "trades": len(own), "used": sum(r["used"] for r in own), "size": median(sizes) if sizes else None, "dispersion": median(wide) if wide else None, "last": own[-1]["trade_day"] if own else None})
    rows.sort(key=lambda r: -r["frequency"])
    mine = next(r for r in rows if r["id"] == company)
    months = dict.fromkeys(sorted({d[:7] for d in span}), 0)
    for r in seen.get(company, []):
        months[r["trade_day"][:7]] = months.get(r["trade_day"][:7], 0) + 1
    return {**mine, "company": company, "rank": 1 + sum(r["frequency"] > mine["frequency"] for r in rows), "months": [{"id": k, "month": k, "trades": v} for k, v in months.items()], "rows": rows,
            "tape": [{"id": str(r["trade"]), "day": r["trade_day"], "ends": r["end_date"], "size": r["notional_m"], "currency": r["currency"], "spread": r["spread_bp"], "used": "yes" if r["used"] else r["why_not_used"]} for r in seen.get(company, [])[::-1][:60]]}


# ---------------------------------------------------------------- risk-free curve
RATES = definition("riskFreeCurve")
RATE_NAMES = {x["id"]: x["name"] for x in RATES["methods"]}


def zero_rates(par):
    """{years: continuous zero rate} from par yields: semiannual coupons, par yields in a straight line between maturities."""
    ts = sorted(par)
    out, discount = {}, {}
    for t in ts:
        if t < 1:  # bills pay once, so their bond-equivalent yield is a zero rate
            out[t] = 2 * math.log(1 + par[t] / 2)
    paid = 0.0
    for k in range(1, int(2 * ts[-1]) + 1):
        c = float(np.interp(k / 2, ts, [par[t] for t in ts])) / 2
        discount[k / 2] = (1 - c * paid) / (1 + c)
        paid += discount[k / 2]
        if k / 2 in par and k > 1:
            out[k / 2] = -math.log(discount[k / 2]) / (k / 2)
    return dict(sorted(out.items()))


def fit_short_rate(process, zeros, volatility):
    """Rate now, long-run mean and speed that come closest to the zero rates, for a given yearly volatility in rate points."""
    from scipy.optimize import least_squares
    ts = list(zeros)

    def curve(x, at=ts):
        rate, mean, speed = x
        s = volatility if process == "vasicek" else volatility / math.sqrt(max(rate, 1e-4))
        return [bohn("discount_bond")(process, rate, mean, speed, s, t)["yield"] for t in at]
    fit = min((least_squares(lambda x: [1e4 * (a - b) for a, b in zip(curve(x), zeros.values())], [zeros[ts[0]], max(zeros[ts[-1]], 0.01), k], bounds=([1e-4, 1e-4, 0.02], [0.3, 0.3, 5]), x_scale=[0.01, 0.01, 0.3]) for k in (0.1, 0.5, 2)), key=lambda f: f.cost)
    return {"rate": float(fit.x[0]), "mean": float(fit.x[1]), "speed": float(fit.x[2]), "rmse": float(np.sqrt(np.mean(fit.fun**2))), "curve": lambda at: curve(fit.x, at)}


@defined("riskFreeCurve", topic="market",
         settings=(choice(RATES, "methods", "method", "Curve"), Num("change", "Change over", 20, 1, 570, 1, "trading days"), Pct("volatility", "Short-rate volatility", 0.01, 0.001, 0.05, 0.001, digits=1, help="Vasicek and CIR: standard deviation of a year's change in the short rate"), DAY))
def risk_free_curve(ctx, method, change, volatility):
    from ..market import Market
    now, before = ctx.market.treasury(), Market(ctx.market.back(change), ctx.market.path).treasury()
    ends = {"now": zero_rates(now), "before": zero_rates(before)}
    name = lambda t: f"{round(t * 12)}-month" if t < 1 else f"{t}-year"
    fits = {k: fit_short_rate(k, ends["now"], volatility) for k in ("vasicek", "cir")}
    model = {k: dict(zip(now, f["curve"](list(now)))) for k, f in fits.items()}
    rows = [{"id": name(t), "label": name(t), "years": t, "par": now[t], "change": 1e4 * (now[t] - before[t]), "zero": ends["now"][t], "vasicek": model["vasicek"][t], "cir": model["cir"][t]} for t in now]
    label = f"{change} trading days ago"
    if method == "par":
        lines = {"Now": now, label: before}
    elif method == "zero":
        lines = {"Now": ends["now"], label: ends["before"]}
    else:
        at = [1 / 12, 0.25, 0.5, *range(1, 31)]
        lines = {"Zero rate": ends["now"], RATE_NAMES[method]: dict(zip(at, fits[method]["curve"](at)))}
    chosen = next(x for x in RATES["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']}")
    return {"method": method, "two": now[2], "ten": now[10], "slope": 1e4 * (now[10] - now[2]), "bills": 1e4 * (now[10] - now[0.25]), "vasicekError": fits["vasicek"]["rmse"], "cirError": fits["cir"]["rmse"],
            "lines": [{"id": f"{s} {t}", "series": s, "years": t, "value": v} for s, c in lines.items() for t, v in c.items()], "rows": rows, "fits": [{"id": k, "model": RATE_NAMES[k], **{x: f[x] for x in ("rate", "mean", "speed", "rmse")}} for k, f in fits.items()]}
