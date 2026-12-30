import numpy as np
from scipy.special import ndtr
from scipy.stats import t as student


def correlated_defaults(intensities, years, correlation=None, copula="gaussian", degrees=4, jumps=None, trials=50000):
    h = np.asarray(intensities, float)
    n = len(h)
    trials = int(min(trials, 4e6 / n))
    rng = np.random.default_rng(20090101)
    if jumps is not None:
        J = np.asarray(jumps, float)
        times = np.full((trials, n), np.inf)
        rate, now = np.tile(h, (trials, 1)), np.zeros(trials)
        for _ in range(n):
            total = rate.sum(1)
            step = np.where(total > 0, rng.exponential(size=trials) / np.where(total > 0, total, 1), np.inf)
            now = now + step
            live = np.flatnonzero(now <= years)
            if not len(live):
                break
            pick = (np.cumsum(rate[live], 1) < (rng.random(len(live)) * total[live])[:, None]).sum(1).clip(0, n - 1)
            times[live, pick] = now[live]
            rate[live] += J[:, pick].T
            rate[np.isfinite(times)] = 0
            now[now > years] = np.inf
    else:
        z = np.sqrt(correlation) * rng.standard_normal((trials, 1)) + np.sqrt(1 - correlation) * rng.standard_normal((trials, n))
        if copula == "t":
            u = student.cdf(z / np.sqrt(rng.chisquare(degrees, (trials, 1)) / degrees), degrees)
        elif copula == "gaussian":
            u = ndtr(z)
        else:
            raise ValueError("copula is gaussian or t")
        times = -np.log(np.clip(1 - u, 1e-300, 1)) / h
    count = (times <= years).sum(1)
    first = times.min(1)
    seen = first <= years
    return {"expectedDefaults": float(count.mean()), "atLeast": {str(k): float((count >= k).mean()) for k in range(1, n + 1)}, "averageFirstDefault": float(first[seen].mean()) if seen.any() else None}
