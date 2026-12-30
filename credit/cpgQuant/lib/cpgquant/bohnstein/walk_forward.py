import numpy as np
import statsmodels.api as sm
from scipy.stats import rankdata


def ratio(s, d):
    m, n = d.sum(), (1 - d).sum()
    return None if m == 0 or n == 0 else float(2 * (rankdata(s)[d == 1].sum() - m * (m + 1) / 2) / (m * n) - 1)


def walk_forward(years, factors, defaulted, firstTest):
    t, y, names = np.asarray(years, int), np.asarray(defaulted, float), list(factors)
    X = sm.add_constant(np.column_stack([np.asarray(factors[n], float) for n in names]), has_constant="add")
    fit = lambda rows: sm.GLM(y[rows], X[rows], family=sm.families.Binomial()).fit()
    preds, real, path = [], [], []
    for year in sorted(set(t[t >= firstTest])):
        past, now = t < year, t == year
        if y[past].sum() < 5:
            raise ValueError(f"fewer than 5 defaults before {year}")
        m = fit(past)
        p = m.predict(X[now])
        preds.append(p)
        real.append(y[now])
        path.append({"year": int(year), "coefficients": dict(zip(names, map(float, m.params[1:]))), "expectedDefaults": float(p.sum()), "actualDefaults": int(y[now].sum())})
    p, r = np.concatenate(preds), np.concatenate(real)
    signs = {n: len({np.sign(s["coefficients"][n]) for s in path}) == 1 for n in names}
    return {"accuracyRatioOutOfTime": ratio(p, r), "accuracyRatioInSample": ratio(fit(np.ones(len(y), bool)).predict(X), y), "defaultsTested": int(r.sum()), "signStable": signs, "years": path}
