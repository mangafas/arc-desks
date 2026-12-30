import math
import statistics


def drivers(intercept, coefficients, firm, means, deviations=None, link="logit"):
    def pd(x):
        s = intercept + sum(b * x[k] for k, b in coefficients.items())
        return 1 / (1 + math.exp(-s)) if link == "logit" else statistics.NormalDist().cdf(s)

    typical, own = pd(means), pd(firm)
    a = {k: pd({**means, k: firm[k]}) - typical for k in coefficients}
    b = {k: own - pd({**firm, k: means[k]}) for k in coefficients}
    share = lambda d: {k: v / (sum(abs(x) for x in d.values()) or 1) for k, v in d.items()}
    out = {"pd": own, "typicalPd": typical, "fromTypical": a, "fromFirm": b, "fromFirmShare": share(b)}
    if deviations:
        w = {k: abs(c) * deviations[k] for k, c in coefficients.items()}
        out["weights"] = share(w)
    return out
