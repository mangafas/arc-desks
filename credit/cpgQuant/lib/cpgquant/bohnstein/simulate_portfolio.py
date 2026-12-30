import numpy as np
from scipy.special import ndtri


def simulate(holdings, factorSds=None, confidence=0.9985, tail=0.01, trials=100000):
    n = len(holdings)
    trials = int(min(trials, 4e7 / n, 400000))
    if trials < 10000:
        raise ValueError("too many holdings: group the small ones")
    names = sorted({f for h in holdings for f in h["factors"]})
    sd = np.array([(factorSds or {}).get(f, 1.0) for f in names])
    B = np.array([[h["factors"].get(f, 0.0) for f in names] for h in holdings], float) * sd
    r2 = np.array([h["r2"] for h in holdings], float)
    size = np.sqrt((B**2).sum(1))
    if ((size == 0) & (r2 > 0)).any():
        raise ValueError("a holding with r2 above 0 needs a factor")
    B = B / np.where(size == 0, 1, size)[:, None] * np.sqrt(r2)[:, None]
    E, p, L = (np.array([h[k] for h in holdings], float) for k in ("exposure", "pd", "lgd"))
    s = np.array([h.get("lgdSd", 0) for h in holdings], float)
    barrier, own, w = ndtri(p), np.sqrt(1 - r2), E / E.sum()
    rng, part = np.random.default_rng(20090101), 20000
    total, cross, second, kept = np.empty(trials), np.zeros(n), np.zeros(n), []
    k = np.where(s > 0, L * (1 - L) / np.where(s > 0, s, 1) ** 2 - 1, 1)
    if (k <= 0).any():
        raise ValueError("an lgdSd is too large for its lgd")
    for lo in range(0, trials, part):
        m = min(part, trials - lo)
        x = rng.standard_normal((m, len(names))) @ B.T + rng.standard_normal((m, n)) * own
        hit = np.argwhere(x < barrier)
        rows, cols = hit[:, 0], hit[:, 1]
        lgd = np.where(s[cols] > 0, rng.beta(np.maximum(L[cols] * k[cols], 1e-9), np.maximum((1 - L[cols]) * k[cols], 1e-9)), L[cols])
        loss = lgd * w[cols]
        t = np.bincount(rows, loss, m)
        total[lo:lo + m] = t
        cross += np.bincount(cols, lgd * t[rows], n)
        kept.append((rows + lo, cols, lgd))
    rows, cols, lgd = (np.concatenate(v) for v in zip(*kept))
    el = p * L
    mean, ul = total.mean(), total.std()
    rc = (cross / trials - np.bincount(cols, lgd, n) / trials * mean) / ul
    var = float(np.quantile(total, confidence))
    worst = np.argsort(-total, kind="stable")[: max(1, int(round(tail * trials)))]
    bad = np.zeros(trials, bool)
    bad[worst] = True
    trc = np.bincount(cols[bad[rows]], lgd[bad[rows]], n) / len(worst)
    capital, es = var - float(w @ el), float(total[worst].mean())
    share = w * trc / (w @ trc)
    spread = np.array([h.get("spread", np.nan) for h in holdings], float) - el
    ratio = lambda a, b: None if not np.isfinite(a) or b <= 0 else float(a / b)
    out = [{"name": h.get("name", str(i + 1)), "weight": float(w[i]), "riskContribution": float(rc[i]), "tailContribution": float(trc[i]), "shareOfCapital": float(share[i]), "capitalRate": float(share[i] * capital / w[i]),
            "capitalEfficiency": float(share[i] / w[i]), "sharpe": ratio(spread[i], rc[i]), "vasicek": ratio(spread[i], share[i] * capital / w[i])} for i, h in enumerate(holdings)]
    res = {"trials": trials, "expectedLoss": float(w @ el), "simulatedMean": float(mean), "unexpectedLoss": float(ul), "lossAtConfidence": var, "capital": capital, "expectedShortfall": es, "yearsBelowMean": float((total < w @ el).mean()), "holdings": out}
    if np.isfinite(spread).all():
        res["expectedSpread"] = float(w @ spread)
        res["sharpe"], res["vasicek"] = ratio(w @ spread, ul), ratio(w @ spread, capital)
    return res
