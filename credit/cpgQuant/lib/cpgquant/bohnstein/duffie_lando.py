import math
import sys

from scipy.integrate import quad

sys.path.insert(0, ".")
from bslib import first_passage, ndtr, need


def duffie_lando(observedAsset, lastKnownAsset, barrier, volatility, drift, noise, yearsSinceKnown, horizon, bias=None):
    need(noise=noise, volatility=volatility, yearsSinceKnown=yearsSinceKnown, horizon=horizon)
    if lastKnownAsset <= barrier:
        raise ValueError("the last known value must be above the barrier")
    u, a, t = -noise**2 / 2 if bias is None else bias, noise, yearsSinceKnown
    v, m, low = volatility**2 * t, drift - volatility**2 / 2, math.log(barrier)
    Y, Z = math.log(observedAsset) - low - u, math.log(lastKnownAsset) - low
    b0 = (a * a + v) / (2 * a * a * v)
    b1 = Y / a**2 + (Z + m * t) / v
    b2 = -b1 + 2 * Z / v
    b3 = (Y**2 / a**2 + (Z + m * t) ** 2 / v) / 2
    scale = math.exp(b1**2 / (4 * b0) - b3) * ndtr(b1 / math.sqrt(2 * b0)) - math.exp(b2**2 / (4 * b0) - b3) * ndtr(-b2 / math.sqrt(2 * b0))

    def density(x):
        J = (Y - x) ** 2 / (2 * a * a) + (Z + m * t - x) ** 2 / (2 * v)
        return math.sqrt(b0 / math.pi) * math.exp(-J) * (1 - math.exp(-2 * x * Z / v)) / scale

    mid, width = b1 / (2 * b0), 1 / math.sqrt(2 * b0)
    top = max(mid, 0) + 12 * width
    points = sorted({p for p in (max(mid - 3 * width, 0), max(mid, 0), max(mid + 3 * width, 0)) if 0 < p < top}) or None
    integral = lambda f: quad(f, 0, top, points=points, limit=400)[0]
    imperfect = integral(lambda x: density(x) * first_passage(math.exp(x), 1.0, volatility, drift, horizon) if x > 0 else 0.0)
    return {"pdImperfect": imperfect, "pdPerfect": first_passage(observedAsset, barrier, volatility, drift, horizon), "densityTotal": integral(density)}
