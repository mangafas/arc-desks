import math
import sys

sys.path.insert(0, ".")
from bslib import asset_for_equity, brentq, bsm_equity, dd, ndtr, need


def merton(debt, rate, maturity, asset=None, volatility=None, equity=None, equityVolatility=None):
    need(debt=debt, maturity=maturity)
    if asset is None:
        need(equity=equity, equityVolatility=equityVolatility)

        def gap(s):
            A = asset_for_equity(equity, debt, s, rate, maturity)
            return bsm_equity(A, debt, s, rate, maturity)[1] * A / equity * s - equityVolatility

        volatility = brentq(gap, 1e-4, equityVolatility)
        asset = asset_for_equity(equity, debt, volatility, rate, maturity)
    need(asset=asset, volatility=volatility)
    E, delta = bsm_equity(asset, debt, volatility, rate, maturity)
    D = asset - E
    return {"assetValue": asset, "assetVolatility": volatility, "equity": E, "debtValue": D, "equityVolatility": delta * asset / E * volatility,
            "spread": -math.log(D / debt) / maturity - rate, "pdRiskNeutral": float(ndtr(-dd(asset, debt, volatility, rate, maturity)))}
