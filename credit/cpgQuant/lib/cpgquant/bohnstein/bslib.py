"""Formulas from Bohn and Stein (2009) shared by the calculators. Page numbers are the book's."""
import math

from scipy.optimize import brentq
from scipy.special import ndtr, ndtri


def phi(x):
    return math.exp(-x * x / 2) / math.sqrt(2 * math.pi)


def need(**values):
    for name, v in values.items():
        if v is None or v <= 0:
            raise ValueError(f"{name} must be positive")


def cumulative(annual, years):
    return 1 - (1 - annual) ** years  # p. 99


def annual(cumulative_pd, years):
    return 1 - (1 - cumulative_pd) ** (1 / years)


def dd(A, X, sigma, drift, T, payout=0.0):
    return (math.log(A / X) + (drift - payout - sigma**2 / 2) * T) / (sigma * math.sqrt(T))  # p. 103, with payouts taken off the drift (p. 142)


def first_passage(A, X0, sigma, drift, T, payout=0.0, growth=0.0):
    """P(assets touch a barrier that starts at X0 and grows at rate growth). Black-Cox, p. 121, restated so that it holds when growth is not zero."""
    if A <= X0:
        return 1.0
    nu, s = drift - payout - growth - sigma**2 / 2, sigma * math.sqrt(T)
    b = math.log(A / X0)
    return float(ndtr((-b - nu * T) / s) + math.exp(-2 * nu * b / sigma**2) * ndtr((-b + nu * T) / s))


def bsm_equity(A, X, sigma, r, T):
    s = sigma * math.sqrt(T)
    d1 = (math.log(A / X) + (r + sigma**2 / 2) * T) / s
    return float(A * ndtr(d1) - X * math.exp(-r * T) * ndtr(d1 - s)), float(ndtr(d1))  # p. 109; second value is dE/dA


def asset_for_equity(E, X, sigma, r, T):
    lo, hi = E, E + X * math.exp(-r * T) + 1e-9
    return brentq(lambda A: bsm_equity(A, X, sigma, r, T)[0] - E, lo, hi * 1.0000001, xtol=1e-12 * hi, rtol=1e-14, maxiter=300)
