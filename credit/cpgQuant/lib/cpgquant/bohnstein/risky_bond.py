import math
import sys

sys.path.insert(0, ".")
from bslib import brentq, cumulative


def risky_bond(payments, rate, lgd, riskNeutralPds=None, riskNeutralPd=None):
    q = riskNeutralPds if riskNeutralPds is not None else [cumulative(riskNeutralPd, t) for t, _ in payments]
    if len(q) != len(payments):
        raise ValueError("give one cumulative probability per payment")
    safe = sum(c * math.exp(-rate * t) for t, c in payments)
    value = sum(c * math.exp(-rate * t) * (1 - lgd * p) for (t, c), p in zip(payments, q))
    spread = 0.0 if value >= safe else brentq(lambda s: sum(c * math.exp(-(rate + s) * t) for t, c in payments) - value, 0, 50)
    return {"value": value, "defaultFreeValue": safe, "expectedLossValue": safe - value, "spread": spread}
