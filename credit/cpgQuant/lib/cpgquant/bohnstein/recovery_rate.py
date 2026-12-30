def recovery_rate(received, face, priceBefore=None, riskFreeYield=None, years=None):
    base = {"face": face}
    if priceBefore is not None:
        base["market"] = priceBefore
    if riskFreeYield is not None and years is not None:
        base["treasury"] = face / (1 + riskFreeYield) ** years
    return {k: {"recovery": received / v, "lgd": 1 - received / v} for k, v in base.items()}
