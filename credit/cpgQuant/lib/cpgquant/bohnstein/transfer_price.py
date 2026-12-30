def transfer_price(spread, hedgeSpread=None, expectedLoss=None, contribution=None, portfolioRatio=None, notional=None, otherIncome=0):
    if hedgeSpread is not None:
        required, method = hedgeSpread, "market cost of hedging"
    elif None not in (expectedLoss, contribution, portfolioRatio):
        required, method = expectedLoss + portfolioRatio * contribution, "expected loss + portfolio ratio x contribution"
    else:
        raise ValueError("give hedgeSpread, or expectedLoss, contribution and portfolioRatio")
    out = {"method": method, "transferPrice": required, "net": spread - required, "unit": "basis points a year"}
    if notional is not None:
        out["netMoney"] = notional * (spread - required) / 1e4 + otherIncome
        out["addsValue"] = out["netMoney"] > 0
    return out
