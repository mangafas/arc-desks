import numpy as np
import statsmodels.api as sm
from scipy.special import ndtr, ndtri
from scipy.stats import beta as law


def lgd_model(lgds, factors, predict, twoStage=False):
    names, y = list(factors), np.asarray(lgds, float)
    X = sm.add_constant(np.column_stack([np.asarray(factors[n], float) for n in names]), has_constant="add")
    P = np.array([[1.0] + [row[n] for n in names] for row in predict])
    if y.min() < 0 or y.max() > 1 or len(y) < 5 * (len(names) + 1):
        raise ValueError("LGDs must lie from 0 to 1, with at least 5 cases per parameter")
    chance = np.ones(len(P))
    if twoStage:
        hit = (y > 0).astype(float)
        if not 0 < hit.sum() < len(hit):
            raise ValueError("two stages need both zero and positive losses")
        chance = sm.GLM(hit, X, family=sm.families.Binomial(sm.families.links.Probit())).fit().predict(P)
        X, y = X[y > 0], y[y > 0]
    m, v = y.mean(), y.var(ddof=1)
    k = m * (1 - m) / v - 1
    if k <= 0:
        raise ValueError("the LGDs are too spread out for a beta distribution")
    a, b = m * k, (1 - m) * k
    z = ndtri(np.clip(law.cdf(y, a, b), 1e-4, 1 - 1e-4))
    fit = sm.OLS(z, X).fit()
    inside = fit.fittedvalues
    scaled = (fit.predict(P) - inside.mean()) / inside.std(ddof=1) if inside.std(ddof=1) > 1e-9 else fit.predict(P)
    plain = law.ppf(ndtr(fit.predict(P)), a, b)
    wide = law.ppf(ndtr(scaled), a, b)
    return {"alpha": float(a), "beta": float(b), "r2": float(fit.rsquared), "coefficients": dict(zip(["constant"] + names, map(float, fit.params))),
            "chanceOfLoss": chance.tolist(), "lgd": (chance * plain).tolist(), "lgdRescaled": (chance * wide).tolist()}
