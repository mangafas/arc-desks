import math

from scipy.optimize import brentq


def cds_curve(rate, recovery, spreads=None, hazards=None, at=None, accrued=0.0, perYear=4, steps=10):
    def survive(t, curve):
        total, last = 0.0, 0.0
        for end, h in curve:
            if t > last:
                total += h * (min(t, end) - last)
            last = end
        if t > last:
            total += curve[-1][1] * (t - last)
        return math.exp(-total)

    def fair(T, curve):
        dt = 1 / perYear / steps
        n = max(1, round(T / dt))
        dt, pay, premium, s0 = T / n, 0.0, 0.0, 1.0
        for i in range(n):
            mid, s1 = (i + 0.5) * dt, survive((i + 1) * dt, curve)
            b, die = math.exp(-rate * mid), s0 - s1
            since = mid % (1 / perYear)
            pay += b * die * (1 - recovery - recovery * accrued * since)
            premium += b * die * since
            s0 = s1
        periods = max(1, round(T * perYear))
        premium += sum(math.exp(-rate * T * k / periods) * survive(T * k / periods, curve) for k in range(1, periods + 1)) * T / periods
        return pay / premium

    curve = []
    if spreads:
        for T, s in sorted(spreads):
            f = lambda h: fair(T, curve + [(T, h)]) - s
            if f(0.0) > 0:
                raise ValueError(f"the {T}-year spread is too low for the shorter ones: a negative default probability")
            curve.append((T, brentq(f, 0.0, 50.0, xtol=1e-13)))
    else:
        curve = [tuple(x) for x in sorted(hazards)]
    points = at or [T for T, _ in curve]
    return {"hazards": [list(c) for c in curve], "at": points, "cumulativePd": [1 - survive(t, curve) for t in points], "fairSpread": [fair(t, curve) for t in points]}
