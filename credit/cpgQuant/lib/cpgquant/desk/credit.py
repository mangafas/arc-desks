"""Credit curves: hazard bootstrap, proxy spreads, CDS upfront and cash settlement."""
from __future__ import annotations

from . import cds
from .dates import d, iso, standard_maturity, t
from .trace import OFF, Trace


def _solve(fn, lo=0.0, hi=5.0, tol=1e-14, iterations=200):
    """Root of an increasing function on [lo, hi] by bisection."""
    f_lo, f_hi = fn(lo), fn(hi)
    if f_lo > 0 or f_hi < 0:
        raise ValueError(f'no root in [{lo}, {hi}]: f(lo)={f_lo:.3g}, f(hi)={f_hi:.3g}')
    for _ in range(iterations):
        mid = (lo + hi) / 2
        if fn(mid) < 0:
            lo = mid
        else:
            hi = mid
        if hi - lo < tol:
            break
    return (lo + hi) / 2


def hazard_bootstrap(as_of, tenors, par_spreads_bp, recovery, discount, trace: Trace = OFF) -> dict:
    """Piecewise-constant hazard rates that reprice each standard CDS at its par spread."""
    if len(tenors) != len(par_spreads_bp) or not tenors:
        raise ValueError('one par spread per tenor')
    as_of_d = d(as_of)
    maturities = [standard_maturity(as_of_d, x) for x in tenors]
    times = [t(as_of_d, m) for m in maturities]
    hazards: list[float] = []
    for i, (maturity, spread) in enumerate(zip(maturities, par_spreads_bp)):
        def excess(h, i=i, maturity=maturity, spread=spread):
            curve = {'times': times[:i + 1], 'hazards': hazards + [h]}
            leg = cds.legs(as_of_d, maturity, recovery, discount, curve)
            return leg['protection'] - spread / 1e4 * leg['rpv01_clean']
        h = _solve(excess)
        hazards.append(h)
        trace(f'{tenors[i]}y pillar', 'find lambda on (t[i-1], t[i]] so that protection = spread x clean RPV01', h,
              maturity=iso(maturity), t=times[i], par_spread_bp=spread)
    curve = {'times': times, 'hazards': hazards, 'maturities': [iso(m) for m in maturities]}
    trace('hazard curve', 'the hazard on each interval, flat after the last pillar', curve)
    return curve


def proxy_spread_curve(tenors, shape, bucket_oas_bp, basis_bp=0.0, trace: Trace = OFF) -> dict:
    """Par spreads for a name with no CDS: bucket OAS x term-structure shape + CDS-bond basis."""
    if len(tenors) != len(shape):
        raise ValueError('one shape factor per tenor')
    spreads = [bucket_oas_bp * s + basis_bp for s in shape]
    for tenor, s, out in zip(tenors, shape, spreads):
        trace(f'{tenor}y', 'bucket_oas_bp x shape + basis_bp', out, shape=s, bucket_oas_bp=bucket_oas_bp,
              basis_bp=basis_bp)
    return {'tenors': list(tenors), 'par_spreads_bp': spreads}


def upfront(as_of, maturity_date, coupon_bp, quoted_spread_bp, recovery, discount, trace: Trace = OFF) -> dict:
    """ISDA converter: quoted spread -> flat hazard -> points upfront, per unit notional."""
    as_of_d, maturity = d(as_of), d(maturity_date)
    t_end = t(as_of_d, maturity)

    def excess(h):
        leg = cds.legs(as_of_d, maturity, recovery, discount, {'times': [t_end], 'hazards': [h]})
        return leg['protection'] - quoted_spread_bp / 1e4 * leg['rpv01_clean']
    h = _solve(excess)
    trace('flat hazard', 'the single lambda at which the quoted spread is the par spread', h,
          quoted_spread_bp=quoted_spread_bp, recovery=recovery)
    leg = cds.legs(as_of_d, maturity, recovery, discount, {'times': [t_end], 'hazards': [h]}, trace)
    cash_date, cash_df = cds.settle_df(as_of_d, discount)
    c = coupon_bp / 1e4
    dirty = (leg['protection'] - c * leg['rpv01']) / cash_df
    trace('dirty upfront', '(protection - coupon x RPV01) / D(cash settle), buyer pays', dirty, cash_settle=cash_date)
    accrued = c * leg['accrued']
    points = dirty + accrued
    trace('points upfront (clean)', 'dirty + coupon x accrued_days / 360', points, accrued=accrued)
    return {'flat_hazard': h, 'points_upfront': points, 'price': 1 - points, 'accrued': accrued,
            'cash_settlement': dirty, 'cash_settle_date': cash_date, 'rpv01_clean': leg['rpv01_clean']}


def cash_settlement(trade_date, maturity_date, coupon_bp, notional, points_upfront_pct, trace: Trace = OFF) -> dict:
    """Cash paid by the protection buyer for a quoted points-upfront trade: clean price less accrued."""
    sched = cds.schedule(trade_date, maturity_date, coupon_bp, notional, trace)
    clean = notional * points_upfront_pct / 100
    trace('clean price', 'notional x points / 100', clean, points_upfront_pct=points_upfront_pct)
    net = clean - sched['accrued']
    trace('buyer pays', 'clean price - accrued (the seller pays the accrued back)', net)
    return {'clean': clean, 'accrued': sched['accrued'], 'accrued_days': sched['accrued_days'], 'net': net}
