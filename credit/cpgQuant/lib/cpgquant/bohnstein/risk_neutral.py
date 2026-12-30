import math
import sys

sys.path.insert(0, ".")
from bslib import annual, cumulative, ndtr, ndtri


def risk_neutral(correlation, years=1, pd=None, cumulativePd=None, priceOfRisk=None, spread=None, lgd=None):
    c = cumulative(pd, years) if cumulativePd is None else cumulativePd
    if not 0 < c < 1:
        raise ValueError("the default probability must lie between 0 and 1")
    if priceOfRisk is None:
        if spread is None or lgd is None:
            raise ValueError("give priceOfRisk, or spread and lgd")
        q = (1 - math.exp(-spread * years)) / lgd
        if not 0 < q < 1:
            raise ValueError("no probability gives this spread at this lgd")
        priceOfRisk = float((ndtri(q) - ndtri(c)) / (correlation * math.sqrt(years)))
    q = float(ndtr(ndtri(c) + correlation * priceOfRisk * math.sqrt(years)))
    return {"cumulativePd": c, "cumulativeRiskNeutralPd": q, "annualRiskNeutralPd": annual(q, years), "priceOfRisk": priceOfRisk}
