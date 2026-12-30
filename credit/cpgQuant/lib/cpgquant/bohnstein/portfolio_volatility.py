import sys

import numpy as np
from scipy.special import ndtri
from scipy.stats import multivariate_normal


def portfolio_volatility(holdings, correlations=None, assetCorrelation=None, loadings=None):
    w, p, L = (np.array([h[k] for h in holdings], float) for k in ("weight", "pd", "lgd"))
    s = np.array([h.get("lgdSd", 0) for h in holdings], float)
    n = len(w)
    if n > 60 and correlations is None:
        raise ValueError("over 60 holdings: use bohnSteinSimulatePortfolio")
    ul = np.sqrt(p * (L**2 + s**2) - (p * L) ** 2)
    if correlations is not None:
        R = np.array(correlations, float)
    else:
        R = np.eye(n)
        x = ndtri(p)
        for i in range(n):
            for j in range(i):
                a = assetCorrelation if assetCorrelation is not None else loadings[i] * loadings[j]
                both = float(multivariate_normal.cdf([x[i], x[j]], cov=[[1, a], [a, 1]]))
                R[i, j] = R[j, i] = (both - p[i] * p[j]) * L[i] * L[j] / (ul[i] * ul[j])
    cov = R * np.outer(ul, ul)
    total = float(np.sqrt(max(w @ cov @ w, 0)))
    rc = cov @ w / total if total > 1e-15 else np.zeros(n)
    out = []
    for i, h in enumerate(holdings):
        row = {"name": h.get("name", str(i + 1)), "expectedLoss": float(p[i] * L[i]), "unexpectedLoss": float(ul[i]), "riskContribution": float(rc[i]), "shareOfRisk": float(w[i] * rc[i] / total) if total > 1e-15 else None}
        if "spread" in h:
            es = h["spread"] - p[i] * L[i]
            row["expectedSpread"], row["sharpe"] = float(es), float(es / rc[i]) if rc[i] > 0 else None
        out.append(row)
    res = {"expectedLoss": float(w @ (p * L)), "unexpectedLoss": total, "sumOfStandAlone": float(w @ ul), "holdings": out}
    if all("spread" in h for h in holdings):
        es = float(sum(x * r["expectedSpread"] for x, r in zip(w, out)))
        res["expectedSpread"], res["sharpe"] = es, es / total if total > 1e-15 else None
    return res
