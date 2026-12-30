"""Dates and day counts. Calendars are weekends only: holiday calendars are an onboarding gap."""
from __future__ import annotations

import calendar
from datetime import date, timedelta

IMM_MONTHS = (3, 6, 9, 12)


def d(value) -> date:
    return value if isinstance(value, date) else date.fromisoformat(value)


def iso(value: date) -> str:
    return value.isoformat()


def add_months(day: date, months: int) -> date:
    month = day.month - 1 + months
    year, month = day.year + month // 12, month % 12 + 1
    return date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def following(day: date) -> date:
    """Business day Following, weekends only."""
    while day.weekday() >= 5:
        day += timedelta(days=1)
    return day


def add_business_days(day: date, n: int) -> date:
    while n > 0:
        day += timedelta(days=1)
        if day.weekday() < 5:
            n -= 1
    return day


def cds_dates(start: date, end: date) -> list[date]:
    """Unadjusted CDS dates (20 Mar/Jun/Sep/Dec) in [start, end]."""
    out, year = [], start.year - 1
    while True:
        for month in IMM_MONTHS:
            day = date(year, month, 20)
            if day > end:
                return out
            if day >= start:
                out.append(day)
        year += 1


def standard_maturity(trade_date, tenor_years: float) -> date:
    """The first CDS date on or after trade date + tenor (in months, rounded)."""
    target = add_months(d(trade_date), round(tenor_years * 12))
    return cds_dates(target, target + timedelta(days=100))[0]


def year_fraction(start: date, end: date, basis: str) -> float:
    if basis == 'ACT/360':
        return (end - start).days / 360
    if basis == 'ACT/365F':
        return (end - start).days / 365
    if basis == '30/360':  # US 30/360 (bond basis)
        d1, d2 = min(start.day, 30), end.day
        if d1 == 30 and d2 == 31:
            d2 = 30
        return ((end.year - start.year) * 360 + (end.month - start.month) * 30 + (d2 - d1)) / 360
    raise ValueError(f'unknown day count {basis!r}')


def t(as_of: date, day: date) -> float:
    """Model time: years from the end of the valuation date to the end of *day*, ACT/365F."""
    return (day - as_of).days / 365
