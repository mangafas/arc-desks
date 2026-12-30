import numpy as np
import statsmodels.api as sm


def default_model(factors, defaulted, firms=None, link="logit", predict=None):
    names, y = list(factors), np.asarray(defaulted, float)
    X = np.column_stack([np.asarray(factors[n], float) for n in names])
    if len(y) != len(X) or not 0 < y.sum() < len(y):
        raise ValueError("give one outcome per row, with both defaults and survivors")
    links = {"logit": sm.families.links.Logit(), "probit": sm.families.links.Probit()}
    fit = sm.GLM(y, sm.add_constant(X, has_constant="add"), family=sm.families.Binomial(links[link])).fit()
    vif = {}
    for i, n in enumerate(names):
        others = np.delete(X, i, 1)
        r2 = sm.OLS(X[:, i], sm.add_constant(others, has_constant="add")).fit().rsquared if others.shape[1] else 0.0
        vif[n] = None if r2 >= 1 else float(1 / (1 - r2))
    chi = (fit.params / fit.bse) ** 2
    years = len(y) / len(set(firms)) if firms else None
    out = {"firmYears": len(y), "defaults": int(y.sum()), "intercept": float(fit.params[0]),
           "factors": {n: {"coefficient": float(fit.params[i + 1]), "error": float(fit.bse[i + 1]), "chi2": float(chi[i + 1]), "vif": vif[n],
                           **({"chi2PerFirm": float(chi[i + 1] / years)} if years else {})} for i, n in enumerate(names)},
           "defaultsPerFactor": float(y.sum() / len(names))}
    if predict:
        P = np.array([[1.0] + [row[n] for n in names] for row in predict])
        out["predictions"] = [float(p) for p in fit.predict(P)]
    return out
