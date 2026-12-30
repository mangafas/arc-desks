import math


def intensity(years, model, start, mean=None, speed=None, volatility=None, jumpRate=None, jumpSize=None):
    k, m, s = speed, mean, volatility

    def survive(t):
        if model == "constant":
            return math.exp(-start * t)
        w = (1 - math.exp(-k * t)) / k
        if model == "jump":
            a = -m * (t - w) - jumpRate / (jumpSize + k) * (jumpSize * t - math.log(1 + w * jumpSize))
            return math.exp(a - w * start)
        if model == "vasicek":
            return math.exp((m - s * s / (2 * k * k)) * (w - t) - s * s * w * w / (4 * k) - w * start)
        if model == "cir":
            g = math.sqrt(k * k + 2 * s * s)
            den = 2 * g + (g + k) * (math.exp(g * t) - 1)
            return math.exp(2 * k * m / s**2 * math.log(2 * g * math.exp((g + k) * t / 2) / den) - 2 * (math.exp(g * t) - 1) / den * start)
        raise ValueError("model is constant, jump, vasicek or cir")

    out = [1 - survive(t) for t in years]
    return {"cumulativePd": out, "constantIntensityPd": [1 - math.exp(-start * t) for t in years], "sensible": all(0 <= p <= 1 for p in out) and out == sorted(out)}
