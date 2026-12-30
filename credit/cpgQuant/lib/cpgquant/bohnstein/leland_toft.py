import math
import sys

sys.path.insert(0, ".")
from bslib import first_passage, ndtr, need, phi


def leland_toft(asset, volatility, rate, payout, coupon, lgd, tax, principal=None, maturity=None, barrier=None, drift=None, horizon=None):
    need(asset=asset, volatility=volatility, rate=rate, coupon=coupon)
    v, m = volatility**2, rate - payout - volatility**2 / 2
    a, z = m / v, math.sqrt(m * m + 2 * v * rate) / v
    g, C, L, r = a + z, coupon, lgd, rate
    if maturity is not None:
        if principal is None:
            raise ValueError("finite maturity needs principal")
        T, P = maturity, principal
        s, e = volatility * math.sqrt(T), math.exp(-r * T)
    if barrier is None:
        if maturity is None:
            barrier = (1 - tax) * C * g / ((1 + g) * r)
        else:
            K = 2 * a * e * ndtr(a * s) - 2 * z * ndtr(z * s) - 2 / s * phi(z * s) + 2 * e / s * phi(a * s) + z - a
            B = -(2 * z + 2 / (z * s * s)) * ndtr(z * s) - 2 / s * phi(z * s) + z - a + 1 / (z * s * s)
            barrier = float((C / r * (K / (r * T) - B) - K * P / (r * T) - tax * C * g / r) / (1 + L * g - (1 - L) * B))
    X = barrier
    if asset <= X:
        raise ValueError(f"assets are at or below the barrier {X:.4g}: in default")
    y, b = asset / X, math.log(asset / X)
    if maturity is None:
        D = C / r * (1 - y**-g) + (1 - L) * X * y**-g
    else:
        q1, q2 = (-b - z * s * s) / s, (-b + z * s * s) / s
        G = y ** (-a + z) * ndtr(q1) + y ** (-a - z) * ndtr(q2)
        H = ndtr((-b - a * s * s) / s) + y ** (-2 * a) * ndtr((-b + a * s * s) / s)
        I = (G - e * H) / (r * T)
        J = (-(y ** (-a + z)) * ndtr(q1) * q1 + y ** (-a - z) * ndtr(q2) * q2) / (z * s)
        D = C / r + (P - C / r) * ((1 - e) / (r * T) - I) + ((1 - L) * X - C / r) * J
    firm = asset + tax * C / r * (1 - y**-g) - L * X * y**-g
    out = {"barrier": X, "debtValue": float(D), "firmValue": float(firm), "equity": float(firm - D), "leverage": float(D / firm), "debtSpread": C / float(D) - r if maturity is None else None}
    if drift is not None and horizon is not None:
        out["cumulativePd"] = first_passage(asset, X, volatility, drift, horizon, payout)
    return out
