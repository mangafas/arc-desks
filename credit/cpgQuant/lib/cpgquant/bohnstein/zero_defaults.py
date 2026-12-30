import numpy as np
from scipy.optimize import brentq
from scipy.special import betaln, log_ndtr, ndtri

X, W = np.polynomial.hermite_e.hermegauss(200)
W = W / W.sum()


def none(p, n, rho):
    if rho == 0:
        return np.exp(n * np.log1p(-p))
    return float((W * np.exp(n * log_ndtr(-(ndtri(p) - np.sqrt(rho) * X) / np.sqrt(1 - rho)))).sum())


def zero_defaults(firms, correlation=0, confidence=0.95, prior=None):
    out = {"upperBound": brentq(lambda p: none(p, firms, correlation) - (1 - confidence), 1e-12, 1 - 1e-9)}
    if prior:
        a, b = prior
        logp = np.linspace(np.log(1e-9), np.log(0.999), 6000)
        p = np.exp(logp)
        dens = np.array([none(v, firms, correlation) for v in p]) * np.exp((a - 1) * logp + (b - 1) * np.log1p(-p) - betaln(a, b)) * p
        cum = np.r_[0, np.cumsum((dens[1:] + dens[:-1]) / 2 * np.diff(logp))]
        out["bayesianBound"] = float(np.exp(np.interp(confidence * cum[-1], cum, logp)))
    return out
