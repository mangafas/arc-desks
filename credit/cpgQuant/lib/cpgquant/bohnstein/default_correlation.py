import math

from scipy.integrate import quad
from scipy.optimize import brentq
from scipy.special import ndtr, ndtri


def joint(p, q, r):
    if abs(r) >= 1:
        return min(p, q) if r > 0 else max(0.0, p + q - 1)
    a, b = ndtri(p), ndtri(q)
    f = lambda t: math.exp(-(a * a + b * b - 2 * t * a * b) / (2 * (1 - t * t))) / (2 * math.pi * math.sqrt(1 - t * t))
    return float(p * q + quad(f, 0, r, limit=200)[0])


def default_correlation(pd1, pd2, assetCorrelation=None, jointPd=None, defaultCorrelation=None):
    s = math.sqrt(pd1 * (1 - pd1) * pd2 * (1 - pd2))
    low, high = max(0.0, pd1 + pd2 - 1), min(pd1, pd2)
    if assetCorrelation is not None:
        j = joint(pd1, pd2, assetCorrelation)
    elif jointPd is not None:
        j = jointPd
    else:
        j = pd1 * pd2 + defaultCorrelation * s
    if not low - 1e-12 <= j <= high + 1e-12:
        raise ValueError(f"the joint probability must lie between {low} and {high}")
    if assetCorrelation is None and joint(pd1, pd2, -0.999) < j < joint(pd1, pd2, 0.9999):
        assetCorrelation = brentq(lambda r: joint(pd1, pd2, r) - j, -0.999, 0.9999)
    return {"jointPd": j, "ifIndependent": pd1 * pd2, "defaultCorrelation": (j - pd1 * pd2) / s, "assetCorrelation": assetCorrelation, "possibleJointPd": [low, high]}
