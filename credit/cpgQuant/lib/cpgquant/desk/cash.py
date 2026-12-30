"""Risky present value of bonds, term loans and revolvers, on a discount and a hazard curve.

Recovery is a fraction of par (of outstanding principal) paid at default. All values
are at the end of the valuation date.
"""
from __future__ import annotations

from datetime import date

from .curves import Discount, Hazard, default_integral
from .dates import add_months, d, t, year_fraction
from .trace import OFF, Trace


def coupon_dates(as_of: date, maturity: date, frequency: int) -> list[date]:
    """Unadjusted coupon dates stepping back from maturity: (last date on or before as_of, then every future date)."""
    step = 12 // frequency
    dates, k = [maturity], 1
    while dates[-1] > as_of:
        dates.append(add_months(maturity, -step * k))
        k += 1
    return dates[::-1]


def outstanding_schedule(amortisation, dates: list[date]) -> list[float]:
    """Fraction of original principal outstanding during each period (dates[i-1], dates[i]]."""
    if amortisation in (None, 'bullet'):
        return [1.0] * (len(dates) - 1)
    steps = sorted((d(s['date']), s['pct'] / 100) for s in amortisation)
    out = []
    for start in dates[:-1]:
        repaid = sum(p for day, p in steps if day <= start)
        out.append(max(1.0 - repaid, 0.0))
    return out


def bond_pv(as_of, maturity_date, coupon_pct, coupon_frequency, day_count, recovery, discount, hazard,
            trace: Trace = OFF) -> dict:
    """Fixed-rate bond per 100 face: dirty and clean price under default risk."""
    as_of_d, maturity = d(as_of), d(maturity_date)
    disc, haz = Discount(discount), Hazard(hazard)
    dates = coupon_dates(as_of_d, maturity, coupon_frequency)
    coupon = coupon_pct / coupon_frequency
    pv_coupons = sum(coupon * disc.df(t(as_of_d, x)) * haz.survival(t(as_of_d, x)) for x in dates[1:])
    trace('coupons', 'sum of coupon_pct / frequency x D(t) x S(t) over future coupon dates', pv_coupons,
          coupon=coupon, count=len(dates) - 1)
    t_m = t(as_of_d, maturity)
    pv_principal = 100 * disc.df(t_m) * haz.survival(t_m)
    trace('principal', '100 x D(T) x S(T)', pv_principal, D=disc.df(t_m), S=haz.survival(t_m))
    pv_recovery = 100 * recovery * default_integral(0.0, t_m, disc, haz)
    trace('recovery', '100 x R x integral over (0, T] of D(u) dF(u)', pv_recovery, recovery=recovery)
    dirty = pv_coupons + pv_principal + pv_recovery
    trace('dirty price', 'coupons + principal + recovery', dirty)
    accrued = coupon_pct * year_fraction(dates[0], as_of_d, day_count)
    trace('accrued', 'coupon_pct x year fraction since the last coupon date', accrued, day_count=day_count,
          last_coupon=dates[0].isoformat())
    clean = dirty - accrued
    trace('clean price', 'dirty - accrued', clean)
    return {'dirty': dirty, 'accrued': accrued, 'clean': clean, 'pv_coupons': pv_coupons,
            'pv_principal': pv_principal, 'pv_recovery': pv_recovery}


def loan_pv(as_of, maturity_date, margin_bp, coupon_frequency, amortisation, recovery, discount, hazard,
            trace: Trace = OFF) -> dict:
    """Floating-rate loan per 100 of principal outstanding today, including the current period's interest.

    Each period pays (forward base rate + margin) x ACT/360 on the principal outstanding in it, then
    any scheduled repayment. The base rate is the discount curve's simple forward; the current
    period's fixing is taken as the forward from today to its end.
    """
    as_of_d, maturity = d(as_of), d(maturity_date)
    disc, haz = Discount(discount), Hazard(hazard)
    dates = coupon_dates(as_of_d, maturity, coupon_frequency)
    out = outstanding_schedule(amortisation, dates)
    scale = 100 / out[0] if out[0] > 0 else 0.0
    pv_interest = pv_principal = pv_recovery = 0.0
    for i in range(1, len(dates)):
        start, end = max(dates[i - 1], as_of_d), dates[i]
        t0, t1 = t(as_of_d, start), t(as_of_d, end)
        tau = year_fraction(dates[i - 1], end, 'ACT/360')
        fwd = (disc.df(t0) / disc.df(t1) - 1) / year_fraction(start, end, 'ACT/360')
        principal = out[i - 1] * scale
        repay = principal - (out[i] * scale if i < len(out) else 0.0)
        df_s = disc.df(t1) * haz.survival(t1)
        pv_interest += principal * (fwd + margin_bp / 1e4) * tau * df_s
        pv_principal += repay * df_s
        pv_recovery += recovery * principal * default_integral(t0, t1, disc, haz)
    trace('interest', 'sum of outstanding x (forward + margin) x ACT/360 x D x S', pv_interest, margin_bp=margin_bp)
    trace('principal', 'sum of repayments x D x S', pv_principal)
    trace('recovery', 'sum of R x outstanding x integral of D dF over each period', pv_recovery, recovery=recovery)
    value = pv_interest + pv_principal + pv_recovery
    trace('value', 'interest + principal + recovery, per 100 outstanding', value)
    return {'value': value, 'pv_interest': pv_interest, 'pv_principal': pv_principal, 'pv_recovery': pv_recovery}


def revolver_pv(as_of, maturity_date, commitment, drawn_amount, margin_bp, facility_fee_bp, fee_basis,
                coupon_frequency, recovery, draw_at_default, discount, hazard, trace: Trace = OFF) -> dict:
    """A revolver as two legs, in currency. Drawn: a bullet loan on the drawn amount plus the fee on it
    if the fee is charged on the whole commitment. Undrawn: fee income on the undrawn amount, less the
    loss on what the borrower draws just before default (draw_at_default x undrawn)."""
    as_of_d, maturity = d(as_of), d(maturity_date)
    disc, haz = Discount(discount), Hazard(hazard)
    undrawn = commitment - drawn_amount
    if undrawn < 0:
        raise ValueError('drawn amount exceeds the commitment')
    trace('undrawn', 'commitment - drawn', undrawn, commitment=commitment, drawn=drawn_amount)
    loan = loan_pv(as_of_d, maturity_date, margin_bp, coupon_frequency, 'bullet', recovery, discount, hazard)
    dates = coupon_dates(as_of_d, maturity, coupon_frequency)
    annuity = sum(year_fraction(dates[i - 1], dates[i], 'ACT/360') * disc.df(t(as_of_d, dates[i]))
                  * haz.survival(t(as_of_d, dates[i])) for i in range(1, len(dates)))
    trace('fee annuity', 'sum of ACT/360 period x D x S', annuity)
    fee = facility_fee_bp / 1e4
    drawn_fee = fee * drawn_amount * annuity if fee_basis == 'commitment' else 0.0
    drawn_value = drawn_amount * loan['value'] / 100 + drawn_fee
    trace('drawn leg', 'drawn x loan value / 100 + fee on drawn (commitment basis only)', drawn_value,
          loan_value=loan['value'], fee_basis=fee_basis)
    fee_pv = fee * undrawn * annuity
    draw_loss = (1 - recovery) * draw_at_default * undrawn * default_integral(0.0, t(as_of_d, maturity), disc, haz)
    trace('undrawn fee', 'fee x undrawn x annuity', fee_pv)
    trace('drawdown loss', '(1 - R) x draw_at_default x undrawn x integral of D dF', draw_loss,
          draw_at_default=draw_at_default)
    undrawn_value = fee_pv - draw_loss
    total = drawn_value + undrawn_value
    trace('value', 'drawn leg + undrawn leg', total)
    return {'drawn_value': drawn_value, 'undrawn_value': undrawn_value, 'undrawn_fee': fee_pv,
            'drawdown_loss': draw_loss, 'total': total}
