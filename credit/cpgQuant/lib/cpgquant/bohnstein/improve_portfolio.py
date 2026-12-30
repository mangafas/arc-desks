import numpy as np
from scipy.optimize import minimize


def improve(holdings, correlations, maxWeight=0.02):
    w, es, ul = (np.array([h[k] for h in holdings], float) for k in ("weight", "expectedSpread", "unexpectedLoss"))
    n = len(w)
    if n > 150:
        raise ValueError("at most 150 holdings")
    R = np.full((n, n), float(correlations)) if np.isscalar(correlations) else np.array(correlations, float)
    np.fill_diagonal(R, 1.0)
    C = R * np.outer(ul, ul)
    w = w / w.sum()
    cap = max(maxWeight, 1.0001 / n)
    risk, ret = float(np.sqrt(w @ C @ w)), float(w @ es)
    rc = C @ w / risk
    scale = ul.mean() ** 2
    fit = minimize(lambda x: x @ C @ x / scale, np.full(n, 1 / n), jac=lambda x: 2 * C @ x / scale, bounds=[(0, cap)] * n, method="SLSQP", options={"maxiter": 500, "ftol": 1e-14},
                   constraints=[{"type": "eq", "fun": lambda x: x.sum() - 1}, {"type": "ineq", "fun": lambda x: (x @ es - ret) / es.max()}])
    rows = [{"name": h.get("name", str(i + 1)), "ratio": float(es[i] / rc[i]) if rc[i] > 0 else None, "against": float(es[i] / rc[i] / (ret / risk)) if rc[i] > 0 else None, "weight": float(w[i]), "efficientWeight": float(fit.x[i]) if fit.success else None} for i, h in enumerate(holdings)]
    return {"expectedSpread": ret, "unexpectedLoss": risk, "sharpe": ret / risk, "capUsed": cap, "efficient": {"expectedSpread": float(fit.x @ es), "unexpectedLoss": float(np.sqrt(fit.x @ C @ fit.x))} if fit.success else "no mix under this cap earns the same return", "holdings": rows}
