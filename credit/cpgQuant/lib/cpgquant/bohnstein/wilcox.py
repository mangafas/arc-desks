import math
import statistics


def wilcox(cashFlows=None, meanCashFlow=None, sdCashFlow=None, liquidation=None, cash=None, currentAssets=None, totalAssets=None):
    if cashFlows is not None:
        meanCashFlow, sdCashFlow = statistics.mean(cashFlows), statistics.stdev(cashFlows)
    if liquidation is None:
        liquidation = cash + 0.7 * (currentAssets - cash) + 0.5 * (totalAssets - currentAssets)
    bet = math.hypot(meanCashFlow, sdCashFlow)
    edge = meanCashFlow / bet
    ruin = 1.0 if edge <= 0 or liquidation <= 0 else ((1 - edge) / (1 + edge)) ** (liquidation / bet)
    return {"ruin": ruin, "liquidation": liquidation, "betSize": bet, "winChance": (1 + edge) / 2}
