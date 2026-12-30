import math

from scipy.special import ndtri


def auc_sample(auc1, auc2, correlation, confidence=0.95, defaults=None, precision=None):
    a, b = auc1 * (1 - auc1), auc2 * (1 - auc2)
    k = float(ndtri((1 + confidence) / 2)) ** 2 * (a + b - 2 * correlation * math.sqrt(a * b))
    out = {}
    if defaults:
        out["largestError"] = math.sqrt(k / defaults)
        out["largestErrorInAccuracyRatio"] = 2 * out["largestError"]
    if precision:
        out["mostDefaultsNeeded"] = math.ceil(k / precision**2)
    return out
