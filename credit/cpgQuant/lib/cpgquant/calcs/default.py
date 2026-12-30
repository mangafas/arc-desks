"""Probability of default, as metrics/probabilityOfDefault.json defines it: one function per method, all on one measure."""
from .common import *

METRIC = definition("probabilityOfDefault")
NAMES = {x["id"]: x["name"] for x in METRIC["methods"]}
NATIVE = {x["id"]: x["measure"] for x in METRIC["methods"]}
MEASURES = {x["id"]: x["name"] for x in METRIC["measures"]}
TAX, PAYOUT, BANKRUPTCY_COSTS, DEBT_MATURITY = 0.21, 0.03, 0.3, 5  # Leland-Toft
ACCOUNTING_ERROR, SINCE_KNOWN = 0.1, 1  # Duffie-Lando
AGENCY = ["AAA", "AA", "A", "BBB", "BB", "B"]


class Obligor:
    """One company's cumulative PD by each method, on the measure asked for."""

    def __init__(self, ctx, company, recovery, premium):
        self.ctx, self.market, self.id, self.recovery, self.premium = ctx, ctx.market, company, recovery, premium
        self.spread = ctx.market.levels[company]

    def pd(self, method, measure, horizon):
        """Structural models carry the measure in the drift of asset value. The others are converted from their own measure."""
        if method in STRUCTURAL:
            r, (value, volatility, _) = self.market.rate(horizon), self.assets
            return STRUCTURAL[method](self, value, volatility, r + (measure == "physical") * self.premium * volatility, horizon)
        p = OTHER_METHODS[method](self, horizon)
        if measure == NATIVE[method] or not 0 < p < 1:
            return p
        shift = self.premium * math.sqrt(horizon)
        return float(_N(_N_inverse(p) + (shift if measure == "riskNeutral" else -shift)))

    @cached_property
    def assets(self):
        """Asset value, asset volatility and what the accounts give, as in Distance to default."""
        from .shares import DISTANCE
        solve, days = DISTANCE["iterative"]
        f = self.market.firm(self.id, days)
        return *solve(self.market, self.id, f, self.market.rate(1), days), f

    @cached_property
    def intensity(self):
        return bohn("cds_curve")(rate=self.market.rate(5), recovery=self.recovery, spreads=[[5, self.spread / 1e4]])["hazards"][0][1]

    @cached_property
    def density(self):
        """Cumulative PD at the maturity of each bond used: at most one a year, the one most funds hold."""
        pick = {}
        for b in sorted(_bonds_by_company(self.ctx).get(self.id, []), key=lambda b: -b["holdings"]):
            if b["years"] <= 12:
                pick.setdefault(round(b["years"]), b)
        use = []
        for b in sorted(pick.values(), key=lambda b: b["years"]):
            if not use or b["years"] - use[-1]["years"] > 0.4:
                use.append(b)
        if len(use) < 2:
            raise ValueError("fewer than two bonds with a price")
        rate = self.market.rate(5)
        return bohn("bond_density")([{"years": b["years"], "coupon": b["coupon"] / 100, "price": _at_flat_rate(b, rate)} for b in use], rate, self.recovery)["bonds"]

    @cached_property
    def rating(self):
        r = latest_ratings(self.ctx).get(self.id)
        if not r:
            raise ValueError("no agency rating")
        return r


def _N(x):
    from scipy.special import ndtr
    return ndtr(x)


def _N_inverse(p):
    from scipy.special import ndtri
    return ndtri(p)


def _bonds_by_company(ctx):
    if "bondsByCompany" not in ctx.__dict__:
        end, _, got = bonds(ctx)
        by = {}
        for b in got:
            by.setdefault(b["company"], []).append(b)
        ctx.__dict__["bondsByCompany"], ctx.__dict__["bondsOf"] = by, end
    return ctx.__dict__["bondsByCompany"]


def _at_flat_rate(b, rate):
    """The bond's dirty price for a face of 1 at its own spread over a flat rate, so the slope of the Treasury curve is not read as default.

    On the calculator's own coupon dates: it rounds their number, and a coupon it leaves out would be read as a gain."""
    times = [b["years"] - k / 2 for k in range(round(b["years"] * 2)) if b["years"] - k / 2 > 1e-9]
    discount = lambda t: math.exp(-(rate + b["spread"] / 1e4) * t)
    return b["coupon"] / 200 * sum(map(discount, times)) + discount(b["years"])


def _bond_implied(o, horizon):
    points, last = o.density, (0.0, 0.0)
    for b in points:
        if not b["explained"]:
            raise ValueError(f"the price of its {b['years']:.1f}-year bond fits no PD at this recovery rate")
        if horizon <= b["years"]:
            return last[1] + (b["cumulativePd"] - last[1]) * (horizon - last[0]) / (b["years"] - last[0])
        last = (b["years"], b["cumulativePd"])
    if horizon <= last[0] + 1:
        return min(1.0, last[1] + points[-1]["density"] * (horizon - last[0]))
    raise ValueError(f"its longest bond with a price runs {last[0]:.1f} years")


def _by_rating(o, horizon):
    letters = o.rating["rating"].rstrip("+-")
    table = _historical(horizon)
    return table[AGENCY.index(letters) if letters in AGENCY else len(AGENCY)]


@lru_cache(maxsize=None)
def _historical(horizon):
    return bohn("transitions")([horizon], table="us")["defaultBy"][str(horizon)]


def _leland_toft(o, value, volatility, drift, horizon):
    f = o.assets[2]
    rate = o.market.rate(5)
    try:
        return bohn("leland_toft")(value, volatility, rate, PAYOUT, (rate + o.spread / 1e4) * f["liabilities"], BANKRUPTCY_COSTS, TAX, principal=f["liabilities"], maturity=DEBT_MATURITY, drift=drift, horizon=horizon)["cumulativePd"]
    except ValueError:
        raise ValueError("asset value is already below the endogenous barrier") from None


def _duffie_lando(o, value, volatility, drift, horizon):
    x = 100 * value / o.assets[2]["defaultPoint"]
    return bohn("duffie_lando")(x, x, 100, volatility, drift, ACCOUNTING_ERROR, SINCE_KNOWN, horizon)["pdImperfect"]


def _dd(o, value, volatility, drift, horizon):
    return bohn("distance_to_default")(value, volatility, drift, horizon, defaultPoint=o.assets[2]["defaultPoint"])


STRUCTURAL = {"bsm": lambda *a: _dd(*a)["pdAtHorizon"], "blackCox": lambda *a: _dd(*a)["pdFirstPassage"], "lelandToft": _leland_toft, "duffieLando": _duffie_lando}
OTHER_METHODS = {"cds": lambda o, horizon: -math.expm1(-o.intensity * horizon), "bonds": _bond_implied, "rating": _by_rating}
if {*STRUCTURAL, *OTHER_METHODS} != set(NAMES):
    raise ValueError("the methods in metrics/probabilityOfDefault.json are not the methods here")


@defined("probabilityOfDefault", topic="credit",
         settings=(COMPANY, choice(METRIC, "methods", "method", "Method"), choice(METRIC, "measures", "measure", "Measure", help="Risk-neutral for pricing and hedging. Physical for expected loss and capital"),
                   Num("horizon", "Horizon", 5, 1, 10, 1, "years"), RECOVERY.but(label="Recovery rate", help="Used by the CDS-implied and bond-implied PD. The market convention for senior unsecured is 40%"),
                   PRICE_OF_RISK, WITH_MARKET, DAY))
def probability_of_default(ctx, company, method, measure, horizon, recovery, priceOfRisk, correlation):
    chosen = next(x for x in METRIC["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']} {chosen['when']}")
    premium = priceOfRisk * correlation
    firms = {id: Obligor(ctx, id, recovery, premium) for id in ctx.market.levels}

    def tried(id, method, measure, horizon):
        try:
            return firms[id].pd(method, measure, horizon), None
        except ValueError as e:
            return None, str(e)

    own, methods = firms[company], []
    for m, name in NAMES.items():
        pd, why = tried(company, m, measure, horizon)
        label = name
        if pd is not None and m == "bonds":
            label += f", {month(ctx.__dict__['bondsOf'])}"
        if pd is not None and m == "rating":
            label += f", {own.rating['rating']}, {month(own.rating['asOf'])}"
        if why:
            ctx.say(f"No {name} PD for {company}: {why}.")
        methods.append({"id": m, "method": name, "label": label, "native": NATIVE[m], "pd": pd, "why": why})
    pd = next(x["pd"] for x in methods if x["id"] == method)
    curve = [{"id": f"{NAMES[m]} {t}", "years": t, "method": NAMES[m], "pd": v} for m in (method, "bonds" if method == "cds" else "cds") for t in range(0, 11) if (v := tried(company, m, measure, t)[0] if t else 0.0) is not None]
    rows = []
    for id, c in ctx.market.companies.items():
        if id in firms:
            rows.append({"id": id, "name": c["name"], "sector": c["sector"], **{k: tried(id, method, k, horizon)[0] for k in MEASURES}, "spread": firms[id].spread})
    if missing := [r["id"] for r in rows if r["riskNeutral"] is None]:
        ctx.say(f"No {NAMES[method]} PD at this horizon for {len(missing)} of {len(rows)} companies: {', '.join(missing)}.")
    finance_arm(ctx, company)
    rows.sort(key=lambda r: -(r["riskNeutral"] if r["riskNeutral"] is not None else -1))
    return {"company": company, "method": method, "measure": measure, "horizon": horizon, "pd": pd, **{k: tried(company, method, k, horizon)[0] for k in MEASURES},
            "annualized": None if pd is None else -math.expm1(math.log1p(-min(pd, 1 - 1e-12)) / horizon), "spread": own.spread, "methods": methods, "curve": curve, "rows": rows}

