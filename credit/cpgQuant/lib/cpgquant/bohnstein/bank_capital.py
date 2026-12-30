from statistics import NormalDist


def bank_capital(marketCap, assetValue, portfolios, franchiseVolatility):
    used = {p["name"]: p["value"] * p["capitalRate"] / assetValue for p in portfolios}
    total, rest = marketCap / assetValue, assetValue - sum(p["value"] for p in portfolios)
    left = total - sum(used.values())
    one = franchiseVolatility * rest / assetValue
    cover = left / one
    return {"capitalRate": total, "usedBy": used, "leftForFranchise": left, "franchiseValue": rest, "franchiseShare": rest / assetValue, "oneDeviation": one, "deviationsCovered": cover, "shortfallProbability": NormalDist().cdf(-cover), "capitalForTwoToThree": [2 * one * assetValue, 3 * one * assetValue]}
