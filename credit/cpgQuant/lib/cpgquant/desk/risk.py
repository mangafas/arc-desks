"""Value one position, and its sensitivities: CS01, IR01, jump-to-default, recovery sensitivity.

A position is one flat dict: the security's terms plus the bank's amounts. A market is
`{as_of, discount, credit: {curve_id: {tenors, par_spreads_bp, recovery}}}`. Values are in the
position's currency, signed from the bank's side.
"""
from __future__ import annotations

import copy
from functools import lru_cache

from . import cds
from .cash import bond_pv, loan_pv, revolver_pv
from .credit import hazard_bootstrap
from .trace import OFF, Trace

SIGN = {'long': 1, 'bought_protection': 1, 'short': -1, 'sold_protection': -1}
PROTECTION = ('single_name_cds', 'index_cds')


def _curve(position, market):
    key = position['credit_curve']
    if key not in market['credit']:
        raise ValueError(f'market has no credit curve {key!r}')
    return market['credit'][key]


def _recovery(position, curve):
    return position.get('recovery', curve['recovery'])


@lru_cache(maxsize=1024)
def _bootstrap(as_of, tenors, spreads, recovery, disc_tenors, disc_rates):
    return hazard_bootstrap(as_of, tenors, spreads, recovery, {'tenors': disc_tenors, 'zero_rates': disc_rates})


def _hazard(market, curve):
    """The bootstrap, cached on its inputs: a book values many positions on few curves. Don't mutate the result."""
    disc = market['discount']
    return _bootstrap(market['as_of'], tuple(curve['tenors']), tuple(curve['par_spreads_bp']), curve['recovery'],
                      tuple(disc['tenors']), tuple(disc['zero_rates']))


def position_value(position, market, trace: Trace = OFF) -> float:
    kind, sign = position['security_type'], SIGN[position['direction']]
    curve = _curve(position, market)
    as_of, disc = market['as_of'], market['discount']
    hazard = _hazard(market, curve)
    trace('hazard curve', f"bootstrap {position['credit_curve']} par spreads at recovery {curve['recovery']}",
          hazard['hazards'], times=hazard['times'])
    r = _recovery(position, curve)
    n = position['notional']
    if kind == 'bond':
        price = bond_pv(as_of, position['maturity_date'], position['coupon_pct'], position['coupon_frequency'],
                        position['day_count'], r, disc, hazard, trace)['dirty']
        value = n * price / 100
    elif kind == 'term_loan':
        price = loan_pv(as_of, position['maturity_date'], position['margin_bp'], position['coupon_frequency'],
                        position.get('amortisation', 'bullet'), r, disc, hazard, trace)['value']
        value = n * price / 100
    elif kind == 'revolver':
        value = revolver_pv(as_of, position['maturity_date'], n, position['drawn_amount'], position['margin_bp'],
                            position['facility_fee_bp'], position.get('fee_basis', 'commitment'),
                            position['coupon_frequency'], r, position.get('draw_at_default', 0.0), disc, hazard,
                            trace)['total']
    elif kind in PROTECTION:
        leg = cds.legs(as_of, position['maturity_date'], r, disc, hazard, trace)
        value = n * (leg['protection'] - position['fixed_coupon_bp'] / 1e4 * leg['rpv01'])
        trace('protection buyer value', 'notional x (protection - coupon x RPV01)', value)
    else:
        raise ValueError(f'{kind!r} is not priced by positionValue')
    return trace('position value', 'sign x value; long and bought protection are +1', sign * value,
                 direction=position['direction'])


def _bump_spreads(market, key, bp):
    out = copy.deepcopy(market)
    out['credit'][key]['par_spreads_bp'] = [s + bp for s in out['credit'][key]['par_spreads_bp']]
    return out


def cs01(position, market, trace: Trace = OFF) -> float:
    base = position_value(position, market)
    up = position_value(position, _bump_spreads(market, position['credit_curve'], 1.0))
    trace('base value', 'positionValue', base)
    trace('value, spreads +1bp', 'positionValue with every par spread of the curve + 1bp, rebootstrapped', up)
    return trace('CS01', 'value(+1bp) - value', up - base)


def ir01(position, market, trace: Trace = OFF) -> float:
    base = position_value(position, market)
    bumped = copy.deepcopy(market)
    bumped['discount']['zero_rates'] = [r + 1e-4 for r in bumped['discount']['zero_rates']]
    up = position_value(position, bumped)
    trace('base value', 'positionValue', base)
    trace('value, rates +1bp', 'positionValue with every zero rate + 1bp; hazards rebootstrapped, spreads fixed', up)
    return trace('IR01', 'value(+1bp) - value', up - base)


def recovery01(position, market, trace: Trace = OFF) -> float:
    base = position_value(position, market)
    bumped, moved = copy.deepcopy(market), dict(position)
    bumped['credit'][position['credit_curve']]['recovery'] += 0.01
    if 'recovery' in moved:
        moved['recovery'] += 0.01
    up = position_value(moved, bumped)
    trace('base value', 'positionValue', base)
    trace('value, recovery +1pt', 'positionValue with recovery + 0.01; hazards rebootstrapped, spreads fixed', up)
    return trace('recovery sensitivity', 'value(R + 0.01) - value', up - base)


def jump_to_default(position, market, trace: Trace = OFF) -> float:
    """Value change if the name defaults now, at the recovery the position is valued with."""
    curve = _curve(position, market)
    r, n, sign = _recovery(position, curve), position['notional'], SIGN[position['direction']]
    kind = position['security_type']
    now = position_value(position, market)
    trace('value now', 'positionValue', now)
    if kind in PROTECTION:
        after = n * (1 - r)
        trace('value at default', 'notional x (1 - R): the protection payout', sign * after, recovery=r)
    elif kind == 'revolver':
        drawn = position['drawn_amount'] + position.get('draw_at_default', 0.0) * (n - position['drawn_amount'])
        after = r * drawn - (drawn - position['drawn_amount'])
        trace('value at default', 'R x (drawn + draw_at_default x undrawn) - the new draw', sign * after,
              exposure=drawn, recovery=r)
    elif kind in ('bond', 'term_loan'):
        after = r * n
        trace('value at default', 'R x notional', sign * after, recovery=r)
    else:
        raise ValueError(f'{kind!r} has no jump-to-default rule')
    return trace('jump to default', 'value at default - value now', sign * after - now)
