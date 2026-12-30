"""Bought protection, priced with the ISDA conventions in desk/. One quoted spread per contract, so one flat default rate."""
from scipy.optimize import brentq

from .desk import cds
from .desk.dates import d, t


def flat_hazard(day, ends, spread_bp, recovery, discount):
    """The one default rate at which a contract to `ends` is worth nothing at `spread_bp`. Same root as desk.credit.upfront, found faster."""
    end = t(d(day), d(ends))

    def excess(h):
        leg = cds.legs(day, ends, recovery, discount, {"times": [end], "hazards": [h]})
        return leg["protection"] - spread_bp / 1e4 * leg["rpv01_clean"]
    return brentq(excess, 0.0, 20.0, xtol=1e-15, rtol=1e-14)


def points(day, ends, coupon_bp, spread_bp, recovery, discount):
    """Clean upfront per 1 of notional, before accrued, at the cash settlement date. Positive: the buyer's contract is worth money."""
    h = flat_hazard(day, ends, spread_bp, recovery, discount)
    leg = cds.legs(day, ends, recovery, discount, {"times": [t(d(day), d(ends))], "hazards": [h]})
    c = coupon_bp / 1e4
    return (leg["protection"] - c * leg["rpv01"]) / cds.settle_df(day, discount)[1] + c * leg["accrued"]


def price(day, hedge, spread_bp, recovery, discount):
    if hedge["ends"] <= day:
        raise ValueError(f"{hedge['hedge']} has ended")
    n = hedge["notional"]
    now, up = (n * points(day, hedge["ends"], hedge["coupon"], s, recovery, discount) for s in (spread_bp, spread_bp + 1))
    return {"value": now, "perBp": up - now, "ifDefaultToday": n * (1 - recovery) - now}


def quantlib_points(day, ends, coupon_bp, spread_bp, recovery, discount):
    """The same number from QuantLib's ISDA engine, to check `points`. Only the discount curve and the settlement date are shared.

    The standard contract counts its last day. QuantLib 1.44.1 differs by that day once only the last coupon is left, in two
    places, both seen on 13 November 2025 with a contract to 20 December. Given a single period it pays 89 days, not 90, so the
    coupon dates here start one period early (a coupon already paid adds nothing). Its own rebate of accrued then counts
    54 days, not 53, so accrued is counted here, to the day after the trade. NoBias leaves out the old half-day in accrued on
    default, as the desk code does.
    """
    import QuantLib as ql

    from .desk.curves import Discount
    when, end, dc = ql.DateParser.parseISO(day), ql.DateParser.parseISO(ends), ql.Actual365Fixed()
    ql.Settings.instance().evaluationDate = when
    # Our curve has a flat forward between and after its points, so the discount factors at a few dates carry it exactly.
    ours = Discount(discount)
    dates = [when, *(when + n for n in sorted({1, 365 * 12, *(max(1, round(365 * y)) for y in discount["tenors"])}))]
    curve = ql.YieldTermStructureHandle(ql.DiscountCurve(dates, [ours.df((x - when) / 365) for x in dates], dc))
    schedule = ql.Schedule(when - 100, end, ql.Period(ql.Quarterly), ql.WeekendsOnly(), ql.Following, ql.Unadjusted, ql.DateGeneration.CDS, False)

    began, cash = max(x for x in schedule if x <= when + 1), cds.settle_df(day, discount)[1]

    def clean(coupon, hazard):
        c = ql.CreditDefaultSwap(ql.Protection.Buyer, 1.0, coupon / 1e4, schedule, ql.Following, ql.Actual360(), True, True, when, ql.FaceValueClaim(), ql.Actual360(True), False, when, 3)
        c.setPricingEngine(ql.IsdaCdsEngine(ql.DefaultProbabilityTermStructureHandle(ql.FlatHazardRate(when, ql.QuoteHandle(ql.SimpleQuote(hazard)), dc)), recovery, curve, False, ql.IsdaCdsEngine.Taylor, ql.IsdaCdsEngine.NoBias))
        return c.NPV(), coupon / 1e4 * (when + 1 - began) / 360
    hazard = brentq(lambda h: sum(clean(spread_bp, h)), 1e-9, 5.0, xtol=1e-14, rtol=1e-13)
    dirty, accrued = clean(coupon_bp, hazard)
    return dirty / cash + accrued
