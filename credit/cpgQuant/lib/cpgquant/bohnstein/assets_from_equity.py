import math
import sys

import numpy as np

sys.path.insert(0, ".")
from bslib import asset_for_equity, need


def assets_from_equity(equities, defaultPoint, rate, horizon=1, periodsPerYear=52, modeledVolatility=None, rawWeight=0.7):
    E = np.asarray(equities, float)
    if len(E) < 20 or (E <= 0).any():
        raise ValueError("give at least 20 positive equity values")
    need(defaultPoint=defaultPoint, horizon=horizon)
    scale = math.sqrt(periodsPerYear)
    s = float(np.diff(np.log(E)).std(ddof=1) * scale)
    for n in range(1, 201):
        A = np.array([asset_for_equity(e, defaultPoint, s, rate, horizon) for e in E])
        new = float(np.diff(np.log(A)).std(ddof=1) * scale)
        if abs(new - s) < 1e-8:
            break
        s = new
    else:
        raise ValueError("did not settle in 200 rounds")
    final = new if modeledVolatility is None else rawWeight * new + (1 - rawWeight) * modeledVolatility
    return {"assetValue": float(A[-1]), "rawVolatility": new, "volatility": final, "rounds": n, "returns": len(E) - 1}
