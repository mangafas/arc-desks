import numpy as np
from scipy.optimize import brentq
from scipy.special import ndtr, ndtri
from scipy.stats import binom

X, W = np.polynomial.hermite_e.hermegauss(120)
W = W / W.sum()


def prudent_pds(grades, correlation=0, confidence=0.75):
    out = []
    for i, (name, _, _) in enumerate(grades):
        n, k = sum(g[1] for g in grades[i:]), sum(g[2] for g in grades[i:])

        def few(p):
            c = ndtr((ndtri(p) - np.sqrt(correlation) * X) / np.sqrt(1 - correlation)) if correlation else np.array([p])
            return float((W * binom.cdf(k, n, c)).sum()) if correlation else float(binom.cdf(k, n, c)[0])

        out.append({"grade": name, "pooledFirms": n, "pooledDefaults": k, "upperBound": 1.0 if k >= n else brentq(lambda p: few(p) - (1 - confidence), 1e-12, 1 - 1e-9)})
    return {"grades": out}
