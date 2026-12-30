"""The accounting split: one market move, two P&Ls.

The loan sits at amortised cost: its reported value is notional less the loss allowance, and only a
change in the allowance reaches reported P&L. The CDS hedge sits at fair value: every mark reaches
reported P&L. Economic P&L marks both.
"""
from __future__ import annotations

from .losses import ecl_allowance
from .risk import position_value
from .trace import OFF, Trace


def accounting_split(loan, hedge, market_before, market_after, ecl_before, ecl_after, trace: Trace = OFF) -> dict:
    loan_before, loan_after = position_value(loan, market_before), position_value(loan, market_after)
    hedge_before, hedge_after = position_value(hedge, market_before), position_value(hedge, market_after)
    allowance_before, allowance_after = ecl_allowance(**ecl_before)['ecl'], ecl_allowance(**ecl_after)['ecl']
    d_loan = trace('loan fair value change', 'positionValue(loan, after) - positionValue(loan, before)',
                   loan_after - loan_before, before=loan_before, after=loan_after)
    d_hedge = trace('hedge fair value change', 'positionValue(hedge, after) - positionValue(hedge, before)',
                    hedge_after - hedge_before, before=hedge_before, after=hedge_after)
    d_allowance = trace('allowance change', 'eclAllowance(after) - eclAllowance(before)',
                        allowance_after - allowance_before, before=allowance_before, after=allowance_after)
    economic = trace('economic P&L', 'loan fair value change + hedge fair value change', d_loan + d_hedge)
    reported = trace('reported P&L', '- allowance change + hedge fair value change', -d_allowance + d_hedge)
    gap = trace('reported - economic', '- allowance change - loan fair value change', reported - economic)
    return {'loan_fair_value_change': d_loan, 'hedge_fair_value_change': d_hedge, 'allowance_change': d_allowance,
            'economic_pnl': economic, 'reported_pnl': reported, 'gap': gap,
            'loan_carrying_before': loan['notional'] - allowance_before,
            'loan_carrying_after': loan['notional'] - allowance_after}
