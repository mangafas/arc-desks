"""Standard CDS: schedule, legs, upfront and settlement (ISDA conventions)."""
from __future__ import annotations

from datetime import timedelta

from .curves import Discount, Hazard, accrual_integral, default_integral
from .dates import add_business_days, cds_dates, d, following, iso, t
from .trace import OFF, Trace

ONE_DAY = timedelta(days=1)


def schedule(trade_date, maturity_date, coupon_bp: float = 0.0, notional: float = 0.0, trace: Trace = OFF) -> dict:
    """Accrual periods of a standard CDS traded on *trade_date* (contract spec, May 2009)."""
    trade, maturity = d(trade_date), d(maturity_date)
    step_in = trade + ONE_DAY
    unadjusted = cds_dates(step_in - timedelta(days=100), maturity)
    adjusted = [following(x) for x in unadjusted]
    begin = max(x for x in adjusted if x <= step_in)
    trace('accrual begin', 'latest adjusted CDS date on or before T+1', iso(begin), trade_date=iso(trade))
    starts = [x for x in adjusted if begin <= x < maturity]
    periods = []
    for i, start in enumerate(starts):
        last = i == len(starts) - 1
        end = maturity + ONE_DAY if last else starts[i + 1]  # exclusive end; the maturity day is accrued
        pay = following(maturity) if last else starts[i + 1]
        days = (end - start).days
        periods.append({'accrual_start': iso(start), 'accrual_end': iso(end - ONE_DAY), 'payment_date': iso(pay),
                        'days': days, 'amount': notional * coupon_bp / 1e4 * days / 360})
    accrued_days = (step_in - begin).days
    trace('periods', 'from accrual begin, one per adjusted CDS date; the last ends on the unadjusted maturity, included',
          len(periods))
    trace('first payment', 'earliest adjusted CDS date after T+1', periods[0]['payment_date'])
    out = {'accrual_begin': iso(begin), 'first_payment_date': periods[0]['payment_date'], 'accrued_days': accrued_days,
           'accrued': notional * coupon_bp / 1e4 * accrued_days / 360, 'periods': periods}
    trace('accrued at trade', 'notional x coupon x accrued_days / 360', out['accrued'], accrued_days=accrued_days)
    return out


def legs(as_of, maturity_date, recovery: float, discount: dict, hazard: dict, trace: Trace = OFF) -> dict:
    """Per unit notional, valued at the end of *as_of*: protection leg, RPV01 (per 1.0 of running coupon,
    dirty, with accrual on default), riskless accrued, and clean RPV01."""
    as_of_d, maturity = d(as_of), d(maturity_date)
    disc, haz = Discount(discount), Hazard(hazard)
    sched = schedule(as_of, maturity_date)
    t_end = t(as_of_d, maturity)
    protection = (1 - recovery) * default_integral(0.0, t_end, disc, haz)
    trace('protection leg', '(1 - R) x integral over (0, T] of D(u) dF(u)', protection, recovery=recovery, T=t_end)
    coupons = aod = 0.0
    for p in sched['periods']:
        start, end = d(p['accrual_start']), d(p['accrual_end'])
        t_start, t_e = t(as_of_d, start - ONE_DAY), t(as_of_d, end)
        coupons += p['days'] / 360 * disc.df(t(as_of_d, d(p['payment_date']))) * haz.survival(t_e)
        aod += 365 / 360 * accrual_integral(max(t_start, 0.0), t_e, t_start, disc, haz)
    trace('coupon annuity', 'sum of days/360 x D(payment) x S(accrual end)', coupons)
    trace('accrual on default', '365/360 x sum of integral (u - accrual start) D(u) dF(u)', aod)
    rpv01 = coupons + aod
    accrued = sched['accrued_days'] / 360
    out = {'protection': protection, 'rpv01': rpv01, 'accrued': accrued, 'rpv01_clean': rpv01 - accrued,
           'par_spread_bp': protection / (rpv01 - accrued) * 1e4}
    trace('RPV01 (dirty)', 'coupon annuity + accrual on default', rpv01)
    trace('RPV01 (clean)', 'RPV01 - accrued_days / 360', out['rpv01_clean'])
    trace('par spread', 'protection / clean RPV01, in bp', out['par_spread_bp'])
    return out


def settle_df(as_of, discount: dict) -> tuple[str, float]:
    """Cash settlement T+3 business days, and its discount factor from the end of T."""
    as_of_d = d(as_of)
    cash = add_business_days(as_of_d, 3)
    return iso(cash), Discount(discount).df(t(as_of_d, cash))
