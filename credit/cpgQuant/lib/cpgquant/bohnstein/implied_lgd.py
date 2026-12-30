import math


def implied_lgd(spread, years, riskNeutralCumulativePd):
    lgd = (1 - math.exp(-spread * years)) / riskNeutralCumulativePd
    return {"lgd": lgd, "possible": lgd <= 1}
