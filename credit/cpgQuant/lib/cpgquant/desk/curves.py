"""Discount and hazard curves, and the ISDA-style integrals over them.

Both curves are piecewise flat in the forward: the discount curve in the
forward rate f (log-linear discount factors between pillars), the hazard curve
in the default intensity lambda. On a sub-interval where both are constant the
leg integrals have closed forms. These are the ISDA CDS Standard Model's, with
Markit's Taylor expansion when |(lambda + f) * dt| < 1e-4.
"""
from __future__ import annotations

import math
from bisect import bisect_left

TAYLOR = 1e-4


class Discount:
    """Zero rates (continuously compounded) at pillar times in years. r(t)*t is linear between
    pillars, flat zero rate before the first, flat forward after the last."""

    def __init__(self, curve: dict):
        self.times = [float(x) for x in curve['tenors']]
        self.rates = [float(x) for x in curve['zero_rates']]
        if not self.times or len(self.times) != len(self.rates) or sorted(self.times) != self.times:
            raise ValueError('discount curve needs increasing tenors and one zero rate each')

    def rt(self, t: float) -> float:
        ts, rs = self.times, self.rates
        if t <= ts[0]:
            return rs[0] * t
        if t >= ts[-1]:
            if len(ts) == 1:
                return rs[0] * t
            f = (rs[-1] * ts[-1] - rs[-2] * ts[-2]) / (ts[-1] - ts[-2])
            return rs[-1] * ts[-1] + f * (t - ts[-1])
        i = bisect_left(ts, t)
        w = (t - ts[i - 1]) / (ts[i] - ts[i - 1])
        return rs[i - 1] * ts[i - 1] * (1 - w) + rs[i] * ts[i] * w

    def df(self, t: float) -> float:
        return math.exp(-self.rt(t))

    def bumped(self, bp: float) -> 'Discount':
        return Discount({'tenors': self.times, 'zero_rates': [r + bp / 1e4 for r in self.rates]})

    def as_dict(self) -> dict:
        return {'tenors': self.times, 'zero_rates': self.rates}


class Hazard:
    """Piecewise-constant default intensity: hazards[i] applies on (times[i-1], times[i]], the last
    one beyond the last time."""

    def __init__(self, curve: dict):
        self.times = [float(x) for x in curve['times']]
        self.hazards = [float(x) for x in curve['hazards']]
        if not self.times or len(self.times) != len(self.hazards):
            raise ValueError('hazard curve needs one hazard per time')

    def integral(self, t: float) -> float:
        total, prev = 0.0, 0.0
        for ti, h in zip(self.times, self.hazards):
            if t <= ti:
                return total + h * (t - prev)
            total += h * (ti - prev)
            prev = ti
        return total + self.hazards[-1] * (t - prev)

    def survival(self, t: float) -> float:
        return math.exp(-self.integral(max(t, 0.0)))

    def as_dict(self) -> dict:
        return {'times': self.times, 'hazards': self.hazards}


def grid(a: float, b: float, *curves) -> list[float]:
    """a, b and every curve pillar strictly between them."""
    inner = {x for c in curves for x in c.times if a < x < b}
    return [a, *sorted(inner), b]


def _pieces(a, b, disc, haz):
    nodes = grid(a, b, disc, haz)
    for t0, t1 in zip(nodes, nodes[1:]):
        if t1 <= t0:
            continue
        s0, s1, d0, d1 = haz.survival(t0), haz.survival(t1), disc.df(t0), disc.df(t1)
        lam = math.log(s0 / s1) / (t1 - t0)
        f = math.log(d0 / d1) / (t1 - t0)
        yield t0, t1, s0, d0, lam, f


def default_integral(a: float, b: float, disc: Discount, haz: Hazard) -> float:
    """Integral over (a, b] of D(u) dF(u): the present value of 1 paid at default, if default is in (a, b]."""
    total = 0.0
    for t0, t1, s0, d0, lam, f in _pieces(a, b, disc, haz):
        big_l, x = lam * (t1 - t0), (lam + f) * (t1 - t0)
        if abs(x) < TAYLOR:
            total += big_l * s0 * d0 * (1 - x / 2 + x ** 2 / 6 - x ** 3 / 24 + x ** 4 / 120)
        else:
            total += big_l / x * s0 * d0 * (1 - math.exp(-x))
    return total


def accrual_integral(a: float, b: float, start: float, disc: Discount, haz: Hazard) -> float:
    """Integral over (a, b] of (u - start) D(u) dF(u), in years: the accrual-on-default factor."""
    total = 0.0
    for t0, t1, s0, d0, lam, f in _pieces(a, b, disc, haz):
        u0, u1 = t0 - start, t1 - start
        big_l, x = lam * (t1 - t0), (lam + f) * (t1 - t0)
        if abs(x) < TAYLOR:
            total += big_l * s0 * d0 * ((u0 + u1) / 2 - (u0 + 2 * u1) / 6 * x + (u0 + 3 * u1) / 24 * x ** 2
                                        - (u0 + 4 * u1) / 120 * x ** 3 + (u0 + 5 * u1) / 720 * x ** 4)
        else:
            k = lam + f
            total += lam * s0 * d0 * ((u0 + 1 / k) / k - (u1 + 1 / k) / k * math.exp(-x))
    return total
