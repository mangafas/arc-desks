"""Concentration, hedge sizing and basis risk."""
from __future__ import annotations

import math

from .trace import OFF, Trace


def concentration(exposures, top_n=10, trace: Trace = OFF) -> dict:
    """exposures: [{bucket, value}], several rows per bucket allowed. Shares are of the total of positive
    bucket exposures; a bucket netting to zero or less carries no concentration."""
    totals: dict[str, float] = {}
    for row in exposures:
        totals[row['bucket']] = totals.get(row['bucket'], 0.0) + row['value']
    positive = {k: v for k, v in totals.items() if v > 0}
    total = sum(positive.values())
    trace('total', 'sum of positive bucket exposures', total, buckets=len(positive))
    if total <= 0:
        return {'total': 0.0, 'buckets': [], 'hhi': 0.0, 'effective_number': 0.0, 'top_n_share': 0.0}
    ranked = sorted(positive.items(), key=lambda kv: (-kv[1], kv[0]))
    buckets = [{'bucket': k, 'value': v, 'share': v / total} for k, v in ranked]
    hhi = sum(b['share'] ** 2 for b in buckets)
    trace('HHI', 'sum of share^2 (1 = one bucket, 1/n = n equal buckets)', hhi)
    top = sum(b['share'] for b in buckets[:top_n])
    trace(f'top {top_n} share', 'sum of the largest top_n shares', top)
    effective = trace('effective number', '1 / HHI', 1 / hhi)
    return {'total': total, 'buckets': buckets, 'hhi': hhi, 'effective_number': effective, 'top_n_share': top}


def hedge_ratio(method, exposure, hedge_per_unit, beta=1.0, trace: Trace = OFF) -> dict:
    """Hedge notional that neutralises the exposure's sensitivity.

    method 'cs01': exposure and hedge_per_unit are CS01s (currency per bp, the hedge's per 1 of notional).
    method 'jtd': jump-to-default amounts. method 'beta': CS01s, the exposure's scaled by beta, the
    regression slope of the exposure's spread changes on the hedge's (proxy and index hedges).
    The result is the notional of protection to buy (positive) or sell (negative)."""
    if method not in ('cs01', 'jtd', 'beta'):
        raise ValueError("method is 'cs01', 'jtd' or 'beta'")
    if hedge_per_unit == 0:
        raise ValueError('hedge has zero sensitivity')
    scale = beta if method == 'beta' else 1.0
    notional = -scale * exposure / hedge_per_unit
    trace('hedge notional', '- beta x exposure sensitivity / hedge sensitivity per unit', notional, method=method,
          exposure=exposure, hedge_per_unit=hedge_per_unit, beta=scale)
    return {'notional': notional}


def basis_risk(exposure_changes_bp, hedge_changes_bp, exposure_cs01, hedge_cs01_per_unit, hedge_notional,
               trace: Trace = OFF) -> dict:
    """Spread-change regression of exposure on hedge, and the P&L volatility left after hedging.

    P&L per period = exposure_cs01 x dS_exposure + hedge_notional x hedge_cs01_per_unit x dS_hedge."""
    n = len(exposure_changes_bp)
    if n != len(hedge_changes_bp) or n < 3:
        raise ValueError('need matching series of at least 3 spread changes')
    mx, my = sum(hedge_changes_bp) / n, sum(exposure_changes_bp) / n
    sxx = sum((x - mx) ** 2 for x in hedge_changes_bp) / (n - 1)
    syy = sum((y - my) ** 2 for y in exposure_changes_bp) / (n - 1)
    sxy = sum((x - mx) * (y - my) for x, y in zip(hedge_changes_bp, exposure_changes_bp)) / (n - 1)
    beta = sxy / sxx
    corr = sxy / math.sqrt(sxx * syy)
    trace('beta', 'cov(exposure, hedge) / var(hedge)', beta)
    trace('correlation', 'cov / (sd exposure x sd hedge)', corr)
    pnl = [exposure_cs01 * y + hedge_notional * hedge_cs01_per_unit * x
           for x, y in zip(hedge_changes_bp, exposure_changes_bp)]
    mp = sum(pnl) / n
    hedged = math.sqrt(sum((p - mp) ** 2 for p in pnl) / (n - 1))
    unhedged = abs(exposure_cs01) * math.sqrt(syy)
    trace('unhedged P&L vol', '|exposure CS01| x sd(exposure changes)', unhedged)
    trace('hedged P&L vol', 'sd of exposure CS01 x dS + hedge notional x hedge CS01 x dS_hedge', hedged)
    effectiveness = 1 - (hedged / unhedged) ** 2 if unhedged else 0.0
    trace('effectiveness', '1 - (hedged vol / unhedged vol)^2', effectiveness)
    return {'beta': beta, 'correlation': corr, 'r_squared': corr * corr, 'unhedged_vol': unhedged,
            'hedged_vol': hedged, 'effectiveness': effectiveness}
