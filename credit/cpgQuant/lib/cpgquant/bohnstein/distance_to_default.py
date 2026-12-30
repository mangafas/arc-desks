import sys

sys.path.insert(0, ".")
from bslib import dd, first_passage, ndtr, need


def distance_to_default(asset, volatility, drift, horizon=1, defaultPoint=None, shortTerm=None, longTerm=None, payout=0):
    if defaultPoint is None:
        if shortTerm is None or longTerm is None:
            raise ValueError("give defaultPoint, or shortTerm and longTerm")
        defaultPoint = shortTerm + longTerm / 2
    need(asset=asset, volatility=volatility, horizon=horizon, defaultPoint=defaultPoint)
    d = dd(asset, defaultPoint, volatility, drift, horizon, payout)
    return {"defaultPoint": defaultPoint, "dd": d, "pdAtHorizon": float(ndtr(-d)), "pdFirstPassage": first_passage(asset, defaultPoint, volatility, drift, horizon, payout)}
