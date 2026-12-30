import numpy as np
from scipy.special import ndtr, ndtri


def typical_defaults(groups, correlation, trials=20000):
    trials = min(int(trials), 200000)
    rng = np.random.default_rng(20090101)
    m = rng.standard_normal(trials)
    total = np.zeros(trials)
    for pd, n in groups:
        total += rng.binomial(int(n), ndtr((ndtri(pd) - np.sqrt(correlation) * m) / np.sqrt(1 - correlation)))
    mean = float(sum(p * n for p, n in groups))
    return {"mean": mean, "median": float(np.median(total)), "yearsBelowMean": float((total < mean).mean()), "percentile95": float(np.quantile(total, 0.95)), "percentile99": float(np.quantile(total, 0.99))}
