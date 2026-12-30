"""The evaluated CDS spread: where a name that has not traded would trade now. metrics/evaluatedSpread.json defines the model and its test.

    from cpgquant.evaluator import Evaluator
    from cpgquant.market import Market
    model = Evaluator(Market())                                  # fitted once, a second
    model.on("2026-06-30")                                       # every company that evening
    model.history("DAL", "2026-01-01", "2026-06-30")             # one company, day by day

Whatever the day, it uses nothing from after that evening: its trades, the coefficients fitted before that month and the test errors seen by then.
"""
import bisect
import math

import numpy as np

INPUTS = {"index": "CDS index", "market": "All other CDS", "sector": "Sector CDS", "share": "Share price"}
PENALTY = 1000  # of the ridge
WIDE = 200  # above it a name moves with the high-yield index
MOST = 0.3  # a larger change is cut to this in the fit
FEWEST = 5000  # changes between trades that a first fit needs
SEEN = 30  # test errors that a range needs
AGES = ((1, 1, "1"), (2, 4, "2-4"), (5, 9, "5-9"), (10, 10**6, "10+"))  # trading days since the last trade
FILL = ((45, "BAMLC0A3CA"), (120, "BAMLC0A4CBBB"), (300, "BAMLH0A1HYBB"), (700, "BAMLH0A2HYB"), (math.inf, "BAMLH0A3HYC"))  # as the store fills


def _carried(days, points):
    """The last value of [(day, value)] on or before each day, or nan."""
    at, v = [d for d, _ in points], [x for _, x in points]
    return np.array([v[i - 1] if (i := bisect.bisect_right(at, d)) else np.nan for d in days], float)


class Tape:
    """Log levels by day and company up to this evening, and which of them were trades."""

    def __init__(self, m):
        self.days = [d for d in m.days if d <= m.evening]
        self.names = sorted(m.companies)
        row, self.col = {d: i for i, d in enumerate(self.days)}, {k: i for i, k in enumerate(self.names)}
        shape = len(self.days), len(self.names)
        self.level, self.traded, share = np.full(shape, np.nan), np.zeros(shape, bool), {}
        for r in m.rows("select day, company, spread_bp, kind from spread_day where day <= ? and kind != 'opening'", m.evening):
            at = row[r["day"]], self.col[r["company"]]
            self.level[at], self.traded[at] = math.log(r["spread_bp"]), r["kind"] == "traded"
        for r in m.rows("select company, day, total_return from share_day where day >= date(?, '-14 days') and day <= ? order by day", self.days[0], m.evening):
            share.setdefault(r["company"], []).append((r["day"], math.log(r["total_return"])))
        self.share = np.column_stack([_carried(self.days, share.get(k, [])) for k in self.names])
        self.index = np.column_stack([np.log(_carried(self.days, m.swap_index(x))) for x in ("US investment grade", "US high yield")])
        # what the bond indexes were known to be on each evening
        bond = [m.rows("select about_on, known_on, value from series_day where series = ? and known_on <= ? and about_on >= date(?, '-14 days') order by about_on", s, m.evening, self.days[0]) for _, s in FILL]
        self.bond = np.column_stack([np.log(_carried(self.days, [(r["known_on"], r["value"]) for r in b])) for b in bond])
        sector = np.array([m.companies[k]["sector"] for k in self.names])
        self.peers = [np.flatnonzero((sector == s) & (np.arange(len(sector)) != i)) for i, s in enumerate(sector)]

    def moves(self, k, a, b):
        """The four inputs from day a to day b (rows of days) for company k, one row per pair."""
        level, change = self.level[a, k], self.level[b] - self.level[a]
        change[:, k] = np.nan
        wide = (level > math.log(WIDE)).astype(int)
        mean = lambda x: np.nansum(x, axis=1) / np.maximum((~np.isnan(x)).sum(axis=1), 1)
        x = np.column_stack([self.index[b, wide] - self.index[a, wide], mean(change), mean(change[:, self.peers[k]]), self.share[b, k] - self.share[a, k]])
        return np.where(np.isfinite(x), x, 0.0)

    def fill(self, k, a, b):
        """The log change that the index fill gives."""
        which = np.searchsorted([math.log(v) for v, _ in FILL[:-1]], self.level[a, k], side="right")
        x = self.bond[b, which] - self.bond[a, which]
        return np.where(np.isfinite(x), x, 0.0)

    def pairs(self):
        """Every change from one trade of a company to its next: company, rows of both days, the inputs, the change and the fill's."""
        out = []
        for k in range(len(self.names)):
            t = np.flatnonzero(self.traded[:, k])
            a, b = t[:-1], t[1:]
            if len(a):
                out.append((np.full(len(a), k), a, b, self.moves(k, a, b), self.level[b, k] - self.level[a, k], self.fill(k, a, b)))
        return [np.concatenate(v) for v in zip(*out)] if out else None


def ridge(x, y, penalty):
    """Coefficients through the origin. The penalty is on inputs over their standard deviation."""
    size = x.std(axis=0) + 1e-12
    z = x / size
    return np.linalg.solve(z.T @ z + penalty * np.eye(z.shape[1]), z.T @ np.clip(y, -MOST, MOST)) / size


def walk(tape, pairs, penalty):
    """{month: coefficients fitted before it}, and every tested trade with its errors."""
    k, a, b, x, y, fill = pairs
    month = np.array([d[:7] for d in tape.days])
    fits, tests = {}, []
    for m in sorted(set(month)):
        start = int(np.argmax(month == m))
        past = b < start
        if past.sum() < FEWEST:
            continue
        fits[m] = ridge(x[past], y[past], penalty)
        now = month[b] == m
        tests.append({"month": np.full(now.sum(), m), "day": b[now], "company": k[now], "age": (b - a)[now], "expected": x[now] @ fits[m], "model": y[now] - x[now] @ fits[m], "fill": y[now] - fill[now], "last": y[now]})
    if not fits or not sum(len(t["age"]) for t in tests):
        raise ValueError(f"the model needs {FEWEST:,} changes between trades from before the month, and there are {len(y):,}. Choose a later day")
    return fits, {n: np.concatenate([t[n] for t in tests]) for n in tests[0]}


def age_of(days):
    return next(i for i, (low, high, _) in enumerate(AGES) if low <= days <= high)


def spans(tests, confidence):
    """The log errors that hold the chosen share of the past, by age. An age seen too seldom has none."""
    out = []
    for low, high, _ in AGES:
        e = tests["model"][(tests["age"] >= low) & (tests["age"] <= high)]
        out.append(tuple(np.quantile(e, [(1 - confidence) / 2, (1 + confidence) / 2])) if len(e) >= SEEN else None)
    return out


def held(tests, confidence):
    """For each tested trade, whether the range known before its month held it. nan where there was none yet."""
    out = np.full(len(tests["age"]), np.nan)
    ages = np.array([age_of(d) for d in tests["age"]])
    for m in sorted(set(tests["month"])):
        before = tests["month"] < m
        known = spans({n: v[before] for n, v in tests.items()}, confidence)
        for i, s in enumerate(known):
            now = (tests["month"] == m) & (ages == i)
            if s:
                out[now] = (tests["model"][now] >= s[0]) & (tests["model"][now] <= s[1])
    return out


class Evaluator:
    """The model fitted month by month on every trade that a market knows."""

    def __init__(self, market, penalty=PENALTY):
        self.tape = Tape(market)
        self.pairs = self.tape.pairs()
        if self.pairs is None:
            raise ValueError(f"nothing had traded twice by {market.evening}")
        self.fits, self.tests = walk(self.tape, self.pairs, penalty)

    def row(self, day=None):
        """The row of the last evening on or before a day. None is the newest."""
        i = len(self.tape.days) if day is None else bisect.bisect_right(self.tape.days, day)
        if not i or self.tape.days[i - 1][:7] not in self.fits:
            raise ValueError(f"the model has coefficients from {min(self.fits)} on")
        return i - 1

    def longest(self, day=None):
        """The longest silence with enough tested trades behind it. A range learnt from shorter ones would look too sure."""
        ages = np.sort(self.tests["age"][self.tests["day"] <= self.row(day)])
        return int(ages[-SEEN]) if len(ages) >= SEEN else 0

    def on(self, day=None, confidence=0.8):
        """{company: its last trade, the evaluated spread that evening and the range}. A company that has never traded is left out."""
        end, tape = self.row(day), self.tape
        seen = self.tests["day"] <= end
        beta, longest = self.fits[tape.days[end][:7]], self.longest(day)
        wide, out = spans({n: v[seen] for n, v in self.tests.items()}, confidence), {}
        for id, k in tape.col.items():
            t = np.flatnonzero(tape.traded[:end + 1, k])
            if not len(t):
                continue
            age, x = int(end - t[-1]), tape.moves(k, t[-1:], np.array([end]))[0]
            last, s = math.exp(tape.level[t[-1], k]), wide[age_of(age)] if 0 < age <= longest else None
            value = last * math.exp(float(x @ beta))
            out[id] = {"day": tape.days[end], "lastTraded": tape.days[t[-1]], "age": age, "last": last, "spread": value, "low": value * math.exp(s[0]) if s else None, "high": value * math.exp(s[1]) if s else None, "moves": x}
        return out

    def history(self, company, start=None, end=None):
        """[{day, spread}] of one company, each day as it was evaluated that evening."""
        tape, k = self.tape, self.tape.col[company]
        t, out = np.flatnonzero(tape.traded[:, k]), []
        for j, d in enumerate(tape.days):
            before = t[t <= j]
            if len(before) and d[:7] in self.fits and (start or d) <= d <= (end or d):
                a = before[-1:]
                out.append({"day": d, "spread": math.exp(tape.level[a[0], k] + float(tape.moves(k, a, np.array([j]))[0] @ self.fits[d[:7]]))})
        return out
