import numpy as np
from statsmodels.duration.hazard_regression import PHReg
from statsmodels.duration.survfunc import SurvfuncRight


def survival(years, defaulted, factors=None, at=None):
    t, d = np.asarray(years, float), np.asarray(defaulted, int)
    km = SurvfuncRight(t, d)
    steps = lambda x: float(km.surv_prob[km.surv_times <= x][-1]) if (km.surv_times <= x).any() else 1.0
    out = {"firms": len(t), "defaults": int(d.sum()), "stillAlive": int((1 - d).sum()), "surviving": {str(x): steps(x) for x in (at or sorted(set(t[d == 1])))}}
    if factors:
        names = list(factors)
        fit = PHReg(t, np.column_stack([np.asarray(factors[n], float) for n in names]), status=d, ties="efron").fit()
        out["factors"] = {n: {"coefficient": float(b), "error": float(s), "hazardRatio": float(np.exp(b))} for n, b, s in zip(names, fit.params, fit.bse)}
    return out
