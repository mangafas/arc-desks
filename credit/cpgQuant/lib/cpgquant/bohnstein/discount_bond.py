import math


def discount_bond(process, rate, meanRate, speed, volatility, years):
    k, mu, s, T = speed, meanRate, volatility, years
    if process == "vasicek":
        b = (1 - math.exp(-k * T)) / k
        log = (mu - s * s / (2 * k * k)) * (b - T) - s * s * b * b / (4 * k) - b * rate
    elif process == "cir":
        g = math.sqrt(k * k + 2 * s * s)
        den = 2 * g + (g + k) * (math.exp(g * T) - 1)
        log = 2 * k * mu / s**2 * math.log(2 * g * math.exp((g + k) * T / 2) / den) - 2 * (math.exp(g * T) - 1) / den * rate
    else:
        raise ValueError("process is vasicek or cir")
    return {"price": math.exp(log), "yield": -log / T}
