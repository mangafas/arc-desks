"""Relative value: fair CDS spreads, and whether gaps to them have closed, as metrics/relativeValue.json defines it."""

from .common import *
from .models import facts

VALUE = definition("relativeValue")
FAIR = {x["id"]: x["name"] for x in VALUE["methods"]}
FEWEST, WEEK = 12, 5


class Levels:
    """Spreads, trades and equity of every evening up to one, for ranking on any of them."""

    def __init__(self, ctx, elasticity):
        self.market = m = ctx.market
        self.elasticity = elasticity
        self.days = [d for d in m.days if d <= m.evening]
        self.at = {d: i for i, d in enumerate(self.days)}
        self.sector = {k: c["sector"] for k, c in m.companies.items()}
        self.spread, self.traded, self.equity = {}, {}, {}
        for r in m.rows("select day, company, spread_bp, last_traded from spread_day where day <= ?", m.evening):
            self.spread.setdefault(r["day"], {})[r["company"]] = r["spread_bp"]
            self.traded.setdefault(r["day"], {})[r["company"]] = r["last_traded"]
        self.rated, self.filed, self.accounts = Ratings(ctx), filings(m), {}

    def _returns(self):
        if not self.equity:
            for id in [*self.market.companies, "^GSPC"]:
                try:
                    p = {d: math.log(t) for d, _, t in self.market.shares(id, 800)}
                except ValueError:
                    continue
                last, full = None, {}
                for d in self.days:
                    last = p.get(d, last)
                    full[d] = last
                self.equity[id] = full
        return self.equity

    def fair(self, method, day):
        """{company: fair spread} on an evening, from what was known then."""
        now = self.spread[day]
        if method == "sector":
            of = {}
            for k, v in now.items():
                of.setdefault(self.sector[k], []).append(v)
            return {k: median(of[self.sector[k]]) for k in now}
        if method == "rating":
            step = {k: r["step"] for k, r in self.rated.on(day).items()}
            ids = [k for k in now if k in step]
            slope, base = np.polyfit([step[k] for k in ids], [math.log(now[k]) for k in ids], 1)
            return {k: math.exp(base + slope * step[k]) for k in ids}
        if method == "equity":
            i, e = self.at[day], self._returns()
            if i < WEEK:
                return {}
            was, index = self.days[i - WEEK], e["^GSPC"]
            return {k: self.spread[was][k] * math.exp(-self.elasticity * (s[day] - s[was] - index[day] + index[was])) for k, s in e.items() if k in now and k in self.spread[was] and s[was] is not None}
        return _regression(Evening(self.market, day, self.filed, self.accounts), now)


def _regression(m, levels):
    from statsmodels.api import OLS, add_constant
    ids, x = [], []
    for id in levels:
        try:
            f = facts(m, id)
        except ValueError:
            continue
        ids.append(id)
        x.append([min(f["dd"], 15), math.log(f["volatility"]), f["equityReturn"], f["leverage"], f["earnings"]])
    fit = OLS([math.log(levels[k]) for k in ids], add_constant(np.array(x))).fit()
    return dict(zip(ids, map(float, np.exp(fit.fittedvalues))))


def _backtest(h, method, weeks, fresh, cost):
    """P&L in basis points of each period: the tightest fifth's widening less the widest fifth's."""
    marks = [d for d in h.days[::-WEEK * weeks][::-1] if h.at[d] >= 21]
    rows, gross, net = [], 0.0, 0.0
    for said_on, until in zip(marks, marks[1:]):
        i, j = h.at[said_on] + 1, h.at[until] + 1
        if j >= len(h.days):
            continue
        a, b, then, fair = h.days[i], h.days[j], h.spread[said_on], h.fair(method, said_on)
        gap = {k: math.log(then[k] / f) for k, f in fair.items() if k in h.spread[a] and k in h.spread[b]}
        if fresh:
            before = lambda day: h.days[h.at[day] - 1]
            gap = {k: v for k, v in gap.items() if (h.traded[said_on][k] or "") >= before(said_on) and h.traded[a][k] == a and h.traded[b][k] >= before(b)}
        if len(gap) < 20:
            continue
        order = sorted(gap, key=lambda k: (gap[k], k))
        n = len(order) // 5
        move = lambda names: float(np.mean([h.spread[b][k] - h.spread[a][k] for k in names]))
        pnl = move(order[:n]) - move(order[-n:])
        gross, net = gross + pnl, net + pnl - 2 * cost
        rows.append({"id": b, "day": b, "pnl": pnl, "names": len(order), "gross": gross, "net": net})
    return rows


@defined("relativeValue", topic="market",
         settings=(choice(VALUE, "methods", "method", "Fair value"), Num("elasticity", "Spread elasticity to equity", 2, 0.25, 6, 0.25, help="Equity lead: % widening for a 1% fall against the S&P 500"), Num("weeks", "Holding period", 1, 1, 8, 1, "weeks", help="Backtest"), Switch("fresh", "Only names that traded", True, help="Backtest. Between trades our spreads follow an index, and a signal can predict that lag, which nobody could trade"), Num("cost", "Round-trip cost", 4, 0, 50, 0.5, "bp", help="Backtest: charged on each leg, each period"), DAY))
def relative_value(ctx, method, elasticity, weeks, fresh, cost):
    m, h = ctx.market, Levels(ctx, elasticity)
    now = h.spread[m.evening]
    fair = {"regression": _regression(m, now), **{k: h.fair(k, m.evening) for k in ("rating", "sector", "equity")}}
    gap = lambda k, id: now[id] / fair[k][id] - 1 if id in fair[k] else None
    logs = {k: math.log(now[k] / f) for k, f in fair[method].items()}
    centre, sd = float(np.mean(list(logs.values()))), float(np.std(list(logs.values()), ddof=1))
    y = np.log([now[k] for k in logs])
    rows = [{"id": k, "name": m.companies[k]["name"], "sector": h.sector[k], "spread": now[k], "fair": fair[method][k], "residual": gap(method, k), "z": (v - centre) / sd, "byRegression": gap("regression", k), "byRating": gap("rating", k), "bySector": gap("sector", k), "byEquity": gap("equity", k), "lastTraded": h.traded[m.evening][k]} for k, v in logs.items()]
    chosen = next(x for x in VALUE["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']}")
    if len(rows) < len(now):
        ctx.say(f"No fair spread by this method for {len(now) - len(rows)} of {len(now)} names.")

    def back():
        tested = _backtest(h, method, weeks, fresh, cost)
        tested = tested if len(tested) >= FEWEST else []
        t = lambda v: float(v.mean() / (v.std(ddof=1) / math.sqrt(len(v))))
        pnl = np.array([r["pnl"] for r in tested])
        cut = len(tested) // 2
        halves = [{"id": n, "half": n, "pnl": float(np.mean([r["pnl"] for r in part])), "t": t(np.array([r["pnl"] for r in part])), "names": float(np.mean([r["names"] for r in part]))} for n, part in (("First", tested[:cut]), ("Second", tested[cut:]))] if tested else []
        return {"periods": len(tested), "pnl": float(pnl.mean()) if tested else None, "net": float(pnl.mean()) - 2 * cost if tested else None, "t": t(pnl) if tested else None, "hit": float((pnl > 0).mean()) if tested else None, "backtest": tested, "halves": halves}
    past = cache(back)
    return Parts({"method": method, "weeks": weeks, "wide": sum(r["residual"] > 0.25 for r in rows), "tight": sum(r["residual"] < -0.25 for r in rows), "r2": 1 - float(((y - np.log([fair[method][k] for k in logs])) ** 2).sum() / ((y - y.mean()) ** 2).sum()),
                  **{k: lambda k=k: past()[k] for k in ("periods", "pnl", "net", "t", "hit", "backtest", "halves")}, "rows": sorted(rows, key=lambda r: -r["residual"])})
