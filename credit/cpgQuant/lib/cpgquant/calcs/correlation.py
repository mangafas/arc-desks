"""Correlated defaults: between two names and in a tranched portfolio, as metrics/assetCorrelation.json and trancheExpectedLoss.json define them."""
import bisect

from .common import *

TRANCHES = definition("trancheExpectedLoss")
COPULAS = {x["id"]: x["name"] for x in TRANCHES["methods"]}
STANDARD = [(0, 0.03), (0.03, 0.07), (0.07, 0.15), (0.15, 1.0)]
SECTORS = ["Autos", "Consumer and retail", "Energy", "Food and staples", "Healthcare", "Industrials and transport", "Materials and chemicals", "Real estate and building", "Technology", "Telecoms and media", "Travel and leisure", "Utilities and power"]
POOLS = [("all", "All names"), ("ig", "Investment grade"), ("hy", "High yield"), *((s, s) for s in SECTORS)]


def default_counts(pd, correlation, degrees=None):
    """Chance of each number of defaults. Given the factor, and for the t copula the common shock, names default independently."""
    from scipy.special import ndtr, ndtri, stdtrit
    from scipy.stats import chi2
    pd = np.asarray(pd, float)
    z = np.linspace(-8, 8, 161)
    w = np.exp(-z * z / 2)
    w /= w.sum()
    shock, sw = np.ones(1), np.ones(1)
    if degrees:
        node, sw = np.polynomial.legendre.leggauss(40)  # over the root of the chi-square, where the integrand is smooth
        low, high = (math.sqrt(chi2.ppf(q, degrees)) for q in (1e-10, 1 - 1e-10))
        root = (high - low) / 2 * node + (high + low) / 2
        sw = sw * chi2.pdf(root**2, degrees) * root
        sw, shock = sw / sw.sum(), root / math.sqrt(degrees)
    barrier = stdtrit(degrees, pd) if degrees else ndtri(pd)
    a = (barrier[None, None, :] * shock[:, None, None] - math.sqrt(correlation) * z[None, :, None]) / math.sqrt(1 - correlation)
    given = ndtr(a).reshape(-1, len(pd))
    weight = np.outer(sw, w).ravel()
    counts = np.zeros((len(given), len(pd) + 1))
    counts[:, 0] = 1
    for i in range(len(pd)):
        p = given[:, i:i + 1]
        counts[:, 1:i + 2] = counts[:, 1:i + 2] * (1 - p) + counts[:, :i + 1] * p
        counts[:, 0] *= 1 - p[:, 0]
    return weight @ counts


def tranche_loss(counts, lgd, low, high):
    loss = lgd * np.arange(len(counts)) / (len(counts) - 1)
    return float(counts @ np.clip(loss - low, 0, high - low)) / (high - low)


@defined("trancheExpectedLoss", topic="loss",
         settings=(choice(TRANCHES, "methods", "method", "Method"), Choice("pool", "Portfolio", "ig", POOLS), Pct("attachment", "Attachment point", 0.03, 0, 0.99, 0.005, digits=1), Pct("detachment", "Detachment point", 0.07, 0.005, 1, 0.005, digits=1), Pct("correlation", "Asset correlation", 0.3, 0, 0.95), Num("degrees", "Degrees of freedom", 4, 3, 30, 1, help="Student t copula only"), Num("maturity", "Maturity", 5, 1, 10, 1, "years"), RECOVERY.but(label="Recovery rate"), DAY),
         setups={"equity tranche": {"attachment": 0, "detachment": 0.03}, "senior tranche": {"attachment": 0.15, "detachment": 1}})
def tranche_expected_loss(ctx, method, pool, attachment, detachment, correlation, degrees, maturity, recovery):
    from ..desk.losses import tranche_expected_loss as large_pool
    if attachment >= detachment:
        raise ValueError("the detachment point must be above the attachment point")
    m = ctx.market
    ids = list(m.levels)
    if pool in ("ig", "hy"):
        last = latest_ratings(ctx)
        ids = [k for k in ids if k in last and (last[k]["step"] <= STEP["BBB-"]) == (pool == "ig")]
    elif pool != "all":
        ids = [k for k in ids if m.companies[k]["sector"] == pool]
    if len(ids) < 2:
        raise ValueError("fewer than two names with a CDS spread in that portfolio")
    lgd, spreads = 1 - recovery, np.array([m.levels[k] for k in ids])
    pds = lambda t: -np.expm1(-spreads / 1e4 / lgd * t)
    freedom = {"gaussian": None, "studentT": int(degrees)}

    @lru_cache(maxsize=None)
    def counts(kind, c, t=maturity):
        return default_counts(pds(t), c, freedom[kind])

    def loss(kind, low, high, c=correlation, t=maturity):
        return large_pool(float(pds(t).mean()), lgd, c, low, high)["expected_loss_fraction"] if kind == "largePool" else tranche_loss(counts(kind, c, t), lgd, low, high)
    path = [0.0] + [loss(method, attachment, detachment, t=t) for t in range(1, int(maturity) + 1)]
    rate = lambda t: math.exp(-m.rate(t) * t)
    lost = sum(rate(t - 0.5) * (path[t] - path[t - 1]) for t in range(1, len(path)))
    paid = sum(rate(t) * (1 - (path[t] + path[t - 1]) / 2) for t in range(1, len(path)))
    c = counts("studentT" if method == "studentT" else "gaussian", correlation)
    pool_loss = lgd * np.arange(len(c)) / len(ids)
    label = lambda a, b: f"{100 * a:g}–{100 * b:g}%"
    tranches = list(dict.fromkeys([(attachment, detachment), *STANDARD]))
    each = lambda c: [float(x) for x in np.cumsum(c[::-1])[::-1]]
    joint, alone = each(c), each(default_counts(pds(maturity), 0.0))
    some = next((n for n in range(1, len(joint)) if max(joint[n], alone[n]) < 0.005), len(joint))
    portfolio = float(lgd * pds(maturity).mean())
    chosen = next(x for x in TRANCHES["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']}")
    if method == "largePool":
        ctx.say("The probabilities and the default count are the Gaussian copula's, for the names in the portfolio.")
    return {"method": method, "label": label(attachment, detachment), "loss": path[-1], "spread": 1e4 * lost / paid, "hit": float(c[pool_loss > attachment + 1e-12].sum()), "wiped": float(c[pool_loss >= detachment - 1e-12].sum()), "portfolio": portfolio, "share": path[-1] * (detachment - attachment) / portfolio, "names": len(ids),
            "methods": [{"id": k, "label": v, "loss": loss(k, attachment, detachment)} for k, v in COPULAS.items()],
            "tranches": [{"id": label(a, b), "label": label(a, b), "loss": loss(method, a, b)} for a, b in STANDARD],
            "curve": [{"id": f"{label(a, b)} {x}", "tranche": label(a, b), "correlation": x, "loss": loss(method, a, b, x)} for a, b in sorted(tranches) for x in (0.01, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9)],
            "defaults": [{"id": f"{n} {s}", "n": str(n), "series": s, "chance": v[n]} for n in range(1, min(some, 13)) for s, v in ((f"Correlation {correlation:.0%}", joint), ("Independent", alone))],
            "rows": [{"id": k, "name": m.companies[k]["name"], "sector": m.companies[k]["sector"], "spread": float(s), "pd": float(p)} for k, s, p in zip(ids, spreads, pds(maturity))]}


# ---------------------------------------------------------------- between two names
ASSET = definition("assetCorrelation")
WAYS = {x["id"]: x["name"] for x in ASSET["methods"]}


class Moves:
    """Weekly returns of every company on one calendar: equity returns, or log changes in the CDS spread."""

    def __init__(self, market, days, cds=False):
        self.market, self.sector = market, {k: c["sector"] for k, c in market.companies.items()}
        spx = [d for d, _, _ in market.shares("^GSPC", days + 1)]
        self.weeks = spx[::-5][::-1]
        first, levels = self.weeks[0], {}
        if cds:
            for r in market.rows("select day, company, spread_bp from spread_day where day between ? and ? order by day", first, market.evening):
                levels.setdefault(r["company"], {})[r["day"]] = r["spread_bp"]
        else:
            for id in [*market.companies, "^GSPC"]:
                try:
                    levels[id] = {d: t for d, _, t in market.shares(id, days + 30)}
                except ValueError:
                    continue
        self.of = {}
        for id, v in levels.items():
            known, path = sorted(v), []
            for w in self.weeks:
                i = bisect.bisect_right(known, w) - 1
                path.append(math.log(v[known[i]]) if i >= 0 else None)
            if None not in path and known[-1] >= self.weeks[-2]:
                self.of[id] = np.diff(path)
        self.spx = self.of.pop("^GSPC", None)

    def average(self, sector, without=()):
        got = [x for id, x in self.of.items() if self.sector[id] == sector and id not in without]
        return np.mean(got, axis=0) if len(got) >= 2 else None

    def factors(self, id, without=()):
        """Betas to the market and to what the sector adds, with the share of variance each explains. The name itself is not in its sector."""
        if id not in self.of:
            raise ValueError(f"too few weeks of returns for {id}")
        sector = self.average(self.sector[id], (id, *without))
        if sector is None:
            raise ValueError(f"fewer than two other companies in the sector of {id}")
        y, m = self.of[id] - self.of[id].mean(), self.spx - self.spx.mean()
        own = sector - sector.mean()
        own = own - (own @ m) / (m @ m) * m
        a, b = float(y @ m / (m @ m)), float(y @ own / (own @ own))
        return {"id": id, "sector": self.sector[id], "betaMarket": a, "betaSector": b, "market": a * a * float(m @ m / (y @ y)), "ofSector": b * b * float(own @ own / (y @ y)), "sd": y.std(ddof=1), "sdMarket": m.std(ddof=1), "sdSector": own.std(ddof=1)}


def basel_correlation(pd):
    w = -math.expm1(-50 * pd) / -math.expm1(-50)
    return 0.12 * w + 0.24 * (1 - w)


@defined("assetCorrelation", topic="credit",
         settings=(COMPANY, OTHER, choice(ASSET, "methods", "method", "Method"), Num("days", "Trading days", 504, 120, 570, 1, help="504 is about two years"), DAY))
def asset_correlation(ctx, company, other, method, days):
    from .default import Obligor
    other = second(ctx, company, other)
    m = ctx.market
    chosen = next(x for x in ASSET["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']} {chosen['when']}")
    pd = {id: Obligor(ctx, id, RECOVERY.start, USUAL_PREMIUM).pd("cds", "physical", 1) for id in m.levels}
    equity, cds = Moves(m, days), Moves(m, days, cds=True)

    def factor_model(a, b):
        x, y = equity.factors(a, (b,)), equity.factors(b, (a,))
        loads = lambda f: {"market": f["betaMarket"], f["sector"]: f["betaSector"]}
        # two names of one sector share its average, each without the other: one factor, with the mean of the two sizes
        sds = {"market": x["sdMarket"], x["sector"]: x["sdSector"], y["sector"]: y["sdSector"]}
        if x["sector"] == y["sector"]:
            sds[x["sector"]] = (x["sdSector"] * y["sdSector"]) ** 0.5
        return bohn("factor_correlation")(loads(x), loads(y), sds, sdA=max(x["sd"], _size(loads(x), sds)), sdB=max(y["sd"], _size(loads(y), sds)))["correlation"]

    def pairwise(moves):
        return lambda a, b: corr(moves.of[a], moves.of[b]) if a in moves.of and b in moves.of else None
    each = {"factorModel": factor_model, "equity": pairwise(equity), "cds": pairwise(cds), "basel": lambda a, b: math.sqrt(basel_correlation(pd[a]) * basel_correlation(pd[b]))}

    def of(way, a, b):
        try:
            return each[way](a, b)
        except ValueError:
            return None
    r = of(method, company, other)
    if r is None:
        raise ValueError(f"no {WAYS[method].lower()} for {company} and {other}: one has no equity price for this window, or fewer than two peers. Choose the CDS or the Basel method")
    d = bohn("default_correlation")(pd[company], pd[other], assetCorrelation=r)
    names, rows = {k: c["name"] for k, c in m.companies.items()}, []
    for id in m.levels:
        try:
            f = equity.factors(id)
        except ValueError:
            f = {}
        rows.append({"id": id, "name": names[id], "sector": m.companies[id]["sector"], "pair": of(method, company, id) if id != company else None, "r2": f["market"] + f["ofSector"] if f else None, "market": f.get("market"), "ofSector": f.get("ofSector"), "betaMarket": f.get("betaMarket"), "pd": pd[id]})
    parts = {r["id"]: r for r in rows}
    moves = cds if method == "cds" else equity
    average = {s: v for s in SECTORS if (v := moves.average(s)) is not None}
    if method in ("factorModel", "basel"):
        ctx.say("The sector chart is of equity returns.")
    variance = [{"id": f"{id} {k}", "series": names[id], "factor": label, "share": parts[id][k] if k else 1 - parts[id]["r2"]} for id in (company, other) if parts[id]["r2"] is not None for k, label in (("market", "Market"), ("ofSector", "Sector"), (None, "Idiosyncratic"))]
    return {"company": company, "other": other, "name": names[company], "otherName": names[other], "method": method, "weeks": len(equity.weeks) - 1, "correlation": r, "defaultCorrelation": d["defaultCorrelation"], "joint": 1e4 * d["jointPd"], "times": d["jointPd"] / d["ifIndependent"], "pd": pd[company], "otherPd": pd[other], "r2": parts[company]["r2"], "otherR2": parts[other]["r2"],
            "methods": [{"id": k, "label": v, "value": x} for k, v in WAYS.items() if (x := of(k, company, other)) is not None], "variance": variance,
            "sectors": [{"id": f"{a} {b}", "a": a, "b": b, "value": corr(average[a], average[b])} for a in average for b in average],
            "curve": [{"id": str(x), "asset": x, "value": bohn("default_correlation")(pd[company], pd[other], assetCorrelation=x)["defaultCorrelation"]} for x in [k / 20 for k in range(19)]], "rows": rows}


def _size(loads, sds):
    return math.sqrt(sum((v * sds[f]) ** 2 for f, v in loads.items()))
