import math

import numpy as np
from scipy.special import ndtri
from scipy.stats import rankdata


def power(scores, defaulted, compare=None, confidence=0.95):
    d = np.asarray(defaulted, int) == 1
    m, n = int(d.sum()), int((~d).sum())
    if m < 2 or n < 2:
        raise ValueError("give at least two defaults and two survivors")
    z = float(ndtri((1 + confidence) / 2))

    def parts(s):
        s = np.asarray(s, float)
        both = rankdata(np.r_[s[d], s[~d]])
        bad = (both[:m] - rankdata(s[d])) / n
        good = 1 - (both[m:] - rankdata(s[~d])) / m
        return bad.mean(), bad, good

    def summary(s):
        A, bad, good = parts(s)
        e = math.sqrt(bad.var(ddof=1) / m + good.var(ddof=1) / n)
        order = np.argsort(-np.asarray(s, float), kind="stable")
        taken = np.cumsum(d[order]) / m
        grid = [0.05, 0.1, 0.2, 0.3, 0.5]
        return {"auc": float(A), "accuracyRatio": float(2 * A - 1), "aucInterval": [float(A - z * e), float(A + z * e)], "accuracyRatioInterval": [float(2 * (A - z * e) - 1), float(2 * (A + z * e) - 1)],
                "defaultsCaught": {str(g): float(taken[max(0, math.ceil(g * len(d)) - 1)]) for g in grid}}

    out = {"defaults": m, "survivors": n, "model": summary(scores)}
    if compare is not None:
        A1, b1, g1 = parts(scores)
        A2, b2, g2 = parts(compare)
        e = math.sqrt((b1 - b2).var(ddof=1) / m + (g1 - g2).var(ddof=1) / n)
        out["other"] = summary(compare)
        out["difference"] = {"accuracyRatio": float(2 * (A1 - A2)), "interval": [float(2 * (A1 - A2 - z * e)), float(2 * (A1 - A2 + z * e))], "clear": bool(abs(A1 - A2) > z * e)}
    return out
