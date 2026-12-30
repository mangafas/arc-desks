import math

from scipy.special import ndtr, ndtri


def default_rate_test(pd, observed=None, firms=None, correlation=0, confidence=0.95, difference=None):
    z, q, out = float(ndtri((1 + confidence) / 2)), 1 - pd, {}
    if difference:
        out["independentFirmsNeeded"] = math.ceil(pd * q / difference**2 * z * z)
    if firms:
        out["margin"] = math.sqrt(pd * q / firms) * z
        out["normalApproximationFair"] = firms * pd * q > 4
    if correlation:
        a, b = math.sqrt(correlation), math.sqrt(1 - correlation)
        out["highestRate"] = float(ndtr((a * ndtri(confidence) + ndtri(pd)) / b))
        out["typicalRate"] = float(ndtr(ndtri(pd) / b))
        if observed:
            out["chanceOfThisOrLower"] = float(ndtr((b * ndtri(observed) - ndtri(pd)) / a))
            shock = float((ndtri(pd) - b * ndtri(observed)) / a)
            out["economyShock"] = shock
            out["oncePerYears"] = 1 / float(ndtr(-abs(shock)))
    if observed is not None and firms and not correlation:
        out["consistent"] = abs(observed - pd) <= out["margin"]
    return out
