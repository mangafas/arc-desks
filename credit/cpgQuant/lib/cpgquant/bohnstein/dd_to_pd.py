import numpy as np
import statsmodels.api as sm


def dd_to_pd(cohorts, at, cap=0.35):
    d, n, k = np.asarray(cohorts, float).T
    if (k > n).any() or len(d) < 5:
        raise ValueError("give at least 5 cohorts, with no more defaults than firms")
    grid = np.linspace(min(d.min(), min(at)), max(d.max(), max(at)), 200)
    for degree in (3, 1):
        fit = sm.GLM(np.c_[k, n - k], np.vander(d / 10, degree + 1), family=sm.families.Binomial()).fit()
        curve = fit.predict(np.vander(grid / 10, degree + 1))
        if (np.diff(curve) <= 1e-12).all():
            break
    pd = np.minimum(fit.predict(np.vander(np.asarray(at, float) / 10, degree + 1)), cap)
    warn = []
    if k.sum() < 1000:
        warn.append(f"{int(k.sum())} defaults: the book asks for at least 400, better 1,000")
    if max(at) > d.max() or min(at) < d.min():
        warn.append("some points lie outside the data")
    return {"pd": [float(p) for p in pd], "degree": degree, "warnings": warn}
