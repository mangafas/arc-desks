def ratios(expectedSpread=None, totalSpread=None, expectedLoss=None, risk=None, capital=None, capitalShare=None, weight=None):
    if expectedSpread is None:
        if totalSpread is None or expectedLoss is None:
            raise ValueError("give expectedSpread, or totalSpread and expectedLoss")
        expectedSpread = totalSpread - expectedLoss
    for name, v in (("risk", risk), ("capital", capital), ("weight", weight)):
        if v is not None and v <= 0:
            raise ValueError(name + " must be positive")
    return {
        "expectedSpread": expectedSpread,
        "sharpe": None if risk is None else expectedSpread / risk,
        "vasicek": None if capital is None else expectedSpread / capital,
        "capitalEfficiency": None if capitalShare is None or weight is None else capitalShare / weight,
    }
