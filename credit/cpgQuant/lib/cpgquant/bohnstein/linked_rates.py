import math


def linked_rates(state, rate, spread, years):
    x, m, k, s = state["start"], state["mean"], state["speed"], state["volatility"]

    def price(a, b, T):
        if b < 0:
            raise ValueError("the loadings on the state must not add up to less than zero")
        if b == 0:
            return math.exp(-a * T)
        v = s * math.sqrt(b)
        g = math.sqrt(k * k + 2 * v * v)
        den = 2 * g + (g + k) * (math.exp(g * T) - 1)
        return math.exp(-a * T + 2 * k * m * b / v**2 * math.log(2 * g * math.exp((g + k) * T / 2) / den) - 2 * (math.exp(g * T) - 1) / den * b * x)

    out = []
    for T in years:
        B, D = price(rate[0], rate[1], T), price(rate[0] + spread[0], rate[1] + spread[1], T)
        out.append({"years": T, "defaultFree": B, "risky": D, "spread": -math.log(D / B) / T})
    return {"movesTogether": (rate[1] * spread[1] > 0) - (rate[1] * spread[1] < 0), "curve": out}
