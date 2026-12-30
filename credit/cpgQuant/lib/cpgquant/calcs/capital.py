"""Economic capital of the loan book, as metrics/economicCapital.json defines it."""
from .. import losses as engine
from ..measures import Book
from .bank import *
from .bank import by_sector, obligors, positions  # noqa: F401

EC_METRIC = definition("economicCapital")
EC_METHODS = {x["id"]: x["name"] for x in EC_METRIC["methods"]}
CONFIDENCE = Pct("confidence", "Confidence level", 0.999, 0.9, 0.9999, 0.0001, digits=2)
ASSET_CORRELATION = Pct("correlation", "Asset correlation", None, 0, 0.9, help="Empty is the Basel formula, 12% to 24%")
TRIALS = 200000


def return_periods(x, cum):
    """The loss exceeded once in so many years."""
    return [{"id": f"1 in {n}", "years": n, "loss": float(x[np.searchsorted(cum, 1 - 1 / n - 1e-13)])} for n in (2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000)]


class Portfolio:
    """The obligors that would cost the bank something, and their loss distribution."""

    def __init__(self, rows, correlation=None):
        self.rows = [r for r in rows if r["loss"] > 0]
        if not self.rows:
            raise ValueError("no obligor would cost the bank anything with these settings")
        self.loss, self.pd = (np.array([r[k] for r in self.rows]) for k in ("loss", "pd"))
        self.rho = engine.basel_correlation(self.pd) if correlation is None else np.full(len(self.rows), float(correlation))
        self.el = float(self.loss @ self.pd)

    def given(self, z):
        """PD of each obligor given the systematic factor, one row per value of z."""
        from scipy.special import ndtr, ndtri
        return ndtr((ndtri(self.pd) - np.sqrt(self.rho) * np.atleast_1d(z)[:, None]) / np.sqrt(1 - self.rho))

    @cached_property
    def volatility(self):
        """UL, and each obligor's risk contribution to it. They add up to it."""
        z = np.linspace(-9, 9, 721)
        w = np.exp(-z * z / 2)
        w /= w.sum()
        p = self.given(z) * self.loss
        cov = (p * w[:, None]).T @ p - np.outer(self.loss * self.pd, self.loss * self.pd)
        np.fill_diagonal(cov, self.loss**2 * self.pd * (1 - self.pd))
        ul = math.sqrt(cov.sum())
        return ul, cov.sum(1) / ul

    def exact(self, confidence, contributions=True):
        x, chance, parts = engine.distribution(self.loss, self.pd, self.rho, 1.0, contributions)
        var, es, tail = engine.tail(x, chance, confidence, parts)
        return {"var": var, "es": es, "ul": self.volatility[0], "tail": tail, "curve": return_periods(x, np.cumsum(chance))}

    def vasicek(self, confidence):
        from scipy.special import ndtri
        bad = self.given(-ndtri(confidence))[0] * self.loss
        q = (np.arange(4000) + 0.5) / 4000
        ranks = self.given(-ndtri(confidence + (1 - confidence) * q)) * self.loss
        whole = self.given(ndtri(q)) @ self.loss
        return {"var": float(bad.sum()), "es": float(ranks.sum(1).mean()), "ul": float(whole.std()), "tail": ranks.mean(0)}

    def monte_carlo(self, confidence, sectorShare, lgd, lgdSd):
        share = {"all": (1 - sectorShare) ** 0.5}
        sd = min(lgdSd, 0.99 * math.sqrt(lgd * (1 - lgd)))
        r = bohn("simulate_portfolio")([{"name": n["id"], "exposure": float(x) / lgd, "pd": float(p), "lgd": lgd, "lgdSd": sd, "r2": float(q), "factors": {**share, n["sector"]: sectorShare**0.5}} for n, x, p, q in zip(self.rows, self.loss, self.pd, self.rho)], confidence=confidence, tail=1 - confidence, trials=TRIALS)
        whole = float(self.loss.sum()) / lgd
        return {"var": r["lossAtConfidence"] * whole, "es": r["expectedShortfall"] * whole, "ul": r["unexpectedLoss"] * whole, "tail": np.array([h["tailContribution"] for h in r["holdings"]]) * self.loss / lgd, "trials": r["trials"]}


def capital_of(p, r):
    """Each obligor's EC, by its share of the loss beyond VaR."""
    return (r["var"] - p.el) * r["tail"] / r["tail"].sum()


def _history(ctx, confidence, correlation, measure, lgd, ccf, recovery):
    out = []
    for d in [r["day"] for r in ctx.book.data.rows("select day from portfolio_day where day <= ? order by day desc", ctx.book.evening)][::10][::-1]:
        then = Context(None, "evening", True)
        then.__dict__["book"] = Book(d, "evening", ctx.book.data)
        p = Portfolio(positions(then, "cds", measure, lgd, ccf, recovery), correlation)
        out.append({"id": d, "day": d, "capital": p.exact(confidence, False)["var"] - p.el, "expectedLoss": p.el})
    return out


@defined("economicCapital", topic="loss", basis="bank",
         settings=(choice(EC_METRIC, "methods", "method", "Method"), CONFIDENCE, ASSET_CORRELATION, Pct("sectorShare", "Share of correlation within sectors", 0.25, 0, 0.9, help="Monte Carlo only"), Pct("lgdSd", "Standard deviation of LGD", 0.25, 0, 0.49, help="Monte Carlo only"),
                   PD_METHOD, MEASURE, BANK_LGD, BANK_CCF, RECOVERY.but(label="CDS recovery rate"), BANK_DAY),
         setups={"downturn": {"lgd": 0.75, "ccf": 0.75, "correlation": 0.3}, "foundation IRB LGD": {"lgd": 0.4}})
def economic_capital(ctx, method, confidence, correlation, sectorShare, lgdSd, pdMethod, measure, lgd, ccf, recovery):
    firms = obligors(ctx, recovery)
    seen = lambda **a: positions(ctx, **{"pdMethod": pdMethod, "measure": measure, "lgd": lgd, "ccf": ccf, "recovery": recovery, "firms": firms, **a})
    p = Portfolio(seen(), correlation)
    by = Parts(exact=lambda: Parts(p.exact(confidence, False), tail=lambda: p.exact(confidence)["tail"]), monteCarlo=lambda: p.monte_carlo(confidence, sectorShare, lgd, lgdSd), vasicek=lambda: p.vasicek(confidence))
    r = by[method]
    other = "riskNeutral" if measure == "physical" else "physical"
    cases = [("CCF 20%", {"ccf": 0.2}, correlation), ("CCF 75%", {"ccf": 0.75}, correlation), ("LGD 40%", {"lgd": 0.4}, correlation), ("Asset correlation 10%", {}, 0.1), ("Asset correlation 30%", {}, 0.3), (f"{'Risk-neutral' if other == 'riskNeutral' else 'Physical'} PDs", {"measure": other}, correlation)]

    def sensitivity():
        base = by["exact"]["var"] - p.el
        for label, change, rho in cases:
            q = Portfolio(seen(**change), rho)
            yield {"id": label, "label": label, "change": (q.exact(confidence, False)["var"] - q.el) / base - 1}

    def rows():
        each = [{**n, "expectedLoss": float(n["pd"] * n["loss"]), "ulContribution": float(u), "capital": float(c), "rate": float(c / n["loss"])} for n, u, c in zip(p.rows, p.volatility[1], capital_of(p, r))]
        return sorted(each, key=lambda x: -x["capital"])
    chosen = next(x for x in EC_METRIC["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']}")
    ctx.say("The sensitivities change one assumption at a time in the one-factor method.")
    out = Parts({"method": method, "confidence": confidence, "capital": r["var"] - p.el, "var": r["var"], "es": r["es"], "expectedLoss": p.el, "ul": r["ul"], "methods": lambda: [{"id": k, "label": v, "capital": by[k]["var"] - p.el} for k, v in EC_METHODS.items()],
                 "sensitivity": lambda: list(sensitivity()), "curve": lambda: by["exact"]["curve"], "history": lambda: _history(ctx, confidence, correlation, measure, lgd, ccf, recovery), "sectors": lambda: by_sector(out["rows"], "capital"), "rows": rows})
    return out


# ---------------------------------------------------------------- regulatory
RWA_METRIC = definition("riskWeightedAssets")
RWA_METHODS = {x["id"]: x["name"] for x in RWA_METRIC["methods"]}
EXTERNAL = {"AAA": 0.2, "AA": 0.2, "A": 0.5, "BBB": 0.75, "BB": 1.0}  # CRE20: below BB- is 150%
UNRATED, BELOW, PD_FLOOR, MINIMUM, OUTPUT_FLOOR = 1.0, 1.5, 0.0005, 0.08, 0.725


@defined("riskWeightedAssets", topic="loss", basis="bank",
         settings=(choice(RWA_METRIC, "methods", "method", "Approach"), PD_METHOD, MEASURE, BANK_LGD.but(help="Advanced IRB only"), BANK_CCF, Pct("seller", "Risk weight of the protection seller", 0.3, 0, 1.5, 0.05, help="30% is a bank rated A under the standardised approach"), RECOVERY.but(label="CDS recovery rate", help="Sets the CDS-implied PD"), BANK_DAY))
def risk_weighted_assets(ctx, method, pdMethod, measure, lgd, ccf, seller, recovery):
    from ..desk.losses import irb_capital
    firms = obligors(ctx, recovery)
    rows = [r for r in positions(ctx, pdMethod, measure, lgd, ccf, recovery, firms) if r["ead"] > 0]
    life = {}
    for x in loans(ctx, ccf):
        life.setdefault(x["company"], []).append((x["ead"], x["years"]))
    p = Portfolio(rows)
    economic = dict(zip((r["id"] for r in p.rows), capital_of(p, p.exact(0.999))))
    irb = lambda pd, own, years: irb_capital(pd, own, 1.0, years, pd_floor=PD_FLOOR)["risk_weight"]
    for r in rows:
        try:
            r["rating"] = firms[r["id"]].rating["rating"]
        except ValueError:
            r["rating"] = None
        r["maturity"] = min(5.0, max(1.0, sum(e * y for e, y in life[r["id"]]) / r["ead"]))
        by = {"foundation": irb(r["pd"], 0.4, 2.5), "advanced": irb(r["pd"], max(lgd, 0.25), r["maturity"]), "standardised": EXTERNAL.get(r["rating"].rstrip("+-"), BELOW) if r["rating"] else UNRATED}
        r["covered"] = min(r["ead"], r["cds"])
        r["by"] = {k: (r["ead"] - r["covered"]) * w + r["covered"] * min(w, seller) for k, w in by.items()}
        r["maturity"] = {"foundation": 2.5, "advanced": r["maturity"]}.get(method)
        r.update(riskWeight=by[method], rwa=r["by"][method], capital=MINIMUM * r["by"][method], economic=float(economic.get(r["id"], 0.0)))
    total = {k: sum(r["by"][k] for r in rows) for k in RWA_METHODS}
    ead = sum(r["ead"] for r in rows)
    chosen = next(x for x in RWA_METRIC["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']}")
    ctx.say(f"EC is the one-factor method of Economic capital, with an LGD of {lgd:.0%}.")
    for r in rows:
        del r["by"]
    return {"method": method, "rwa": total[method], "weight": total[method] / ead, "capital": MINIMUM * total[method], "floor": OUTPUT_FLOOR * total["standardised"], "ead": ead, "unrated": sum(r["rating"] is None for r in rows),
            "methods": [{"id": k, "label": v, "rwa": total[k]} for k, v in RWA_METHODS.items()], "sectors": by_sector(rows, "rwa"), "rows": rows}
