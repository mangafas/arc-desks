"""Prices and hedges of loans and CDS, as metrics/cdsUpfront.json, markToMarket.json, cs01.json and hedgeRatio.json define them."""
from datetime import date

from .. import pricing
from ..desk import cash
from ..desk.curves import Discount
from ..desk.dates import d, t, year_fraction
from .bank import BANK_CCF, BANK_LGD, by_sector
from ..data import ENDS
from .common import *
from .default import Obligor

ONE_SPREAD = "One five-year spread for each obligor, whatever the maturity."
AMOUNT = Num("amount", "Notional", 25, 0.5, 1000, 0.5, "$m")
RUNS = Num("years", "Maturity", 5, 1, 10, 1, "years")


# ---------------------------------------------------------------- one contract
@defined("cdsUpfront", topic="desk",
         settings=(COMPANY, SPREAD.but(label="CDS spread"), AMOUNT, RUNS, Choice("coupon", "Coupon", "100", [("100", "100 bp"), ("500", "500 bp")]), RECOVERY, DAY))
def cds_upfront(ctx, company, spread, amount, years, coupon, recovery):
    m, c = ctx.market, int(coupon)
    s, day, ends = spread or m.levels[company], m.evening, contract_end(m.evening, years)

    def one(x, n=1.0, coupon=c, curve=m.curve, recovery=recovery):
        return pricing.price(day, {"hedge": company, "ends": ends, "notional": n, "coupon": coupon}, x, recovery, curve)
    r = one(s, amount)
    leg = contract_legs(day, ends, s, recovery, m.curve)
    accrued = amount * c / 1e4 * leg["accrued"]
    higher = m.curve | {"zero_rates": [z + 1e-4 for z in m.curve["zero_rates"]]}
    over = np.linspace(max(5, 0.3 * s), max(3 * s, 600), 25).tolist()
    rows = []
    for id, x in m.levels.items():
        p = one(x)
        rows.append({"id": id, "name": m.companies[id]["name"], "sector": m.companies[id]["sector"], "spread": x, "points": p["value"], "rpv01": contract_legs(day, ends, x, recovery, m.curve)["rpv01_clean"], "cs01": 1e4 * p["perBp"], "jtd": 10 * p["ifDefaultToday"]})
    return {"company": company, "spread": s, "ends": ends, "upfront": r["value"], "points": r["value"] / amount, "accrued": accrued, "cash": r["value"] - accrued, "rpv01": leg["rpv01_clean"], "cs01": 1e3 * r["perBp"], "ir01": 1e3 * (one(s, amount, curve=higher)["value"] - r["value"]), "rec01": 1e3 * (one(s, amount, recovery=min(0.95, recovery + 0.01))["value"] - r["value"]), "jtd": r["ifDefaultToday"],
            "lines": [{"id": f"{x:.0f} {k}", "spread": x, "coupon": f"{k} bp coupon", "points": one(x, coupon=k)["value"]} for k in (100, 500) for x in over],
            "rows": rows}


def contract_legs(day, ends, spread, recovery, curve):
    from ..desk.cds import legs
    return legs(day, ends, recovery, curve, {"times": [t(d(day), d(ends))], "hazards": [pricing.flat_hazard(day, ends, spread, recovery, curve)]})


# ---------------------------------------------------------------- the bank's loans and contracts
def loan_mtm(day, curve, x, spread, lgd, recovery):
    """What a loan is worth over its drawn balance, clean of accrued interest. The CDS recovery rate sets the hazard rate, the LGD what the loan loses."""
    hazard = {"times": [t(d(day), d(x["ends_on"]))], "hazards": [pricing.flat_hazard(day, x["ends_on"], spread, recovery, curve)]}
    fee = x["fee_bp"] or 0
    worth = cash.revolver_pv(day, x["ends_on"], x["committed"], x["drawn"], x["margin_bp"], fee, "undrawn", 4, 1 - lgd, x["ccf"], curve, hazard)["total"]
    last, following = cash.coupon_dates(d(day), d(x["ends_on"]), 4)[:2]
    base = (1 / Discount(curve).df(t(d(day), following)) - 1) / year_fraction(d(day), following, "ACT/360")
    accrued = year_fraction(last, d(day), "ACT/360") * (x["drawn"] * (base + x["margin_bp"] / 1e4) + (x["committed"] - x["drawn"]) * fee / 1e4)
    return worth - accrued - x["drawn"]


BOOK = f"select d.loan as id, d.company, l.kind, {ENDS} as ends_on, l.margin_bp, l.fee_bp, d.committed_m as committed, d.drawn_m as drawn, d.sold_open_m as sold from loan_day d join loan l using(loan) where d.day = ? and d.committed_m > 0 order by d.loan"


def loan_book(ctx, ccf):
    """Each loan less the share already sold, with the CCF it draws at by default."""
    out = []
    for x in ctx.book.data.rows(BOOK, ctx.book.evening):
        kept = 1 - x["sold"] / x["committed"]
        out.append(x | {"committed": kept * x["committed"], "drawn": kept * x["drawn"], "ccf": 1.0 if x["kind"] == "letters of credit" else ccf})
    return out


def years_left(ctx, ends):
    return (date.fromisoformat(ends) - date.fromisoformat(ctx.book.evening)).days / 365.25


@defined("markToMarket", topic="desk", basis="bank",
         settings=(BANK_LGD.but(label="Loan LGD"), BANK_CCF, RECOVERY.but(label="CDS recovery rate"), BANK_DAY))
def mark_to_market(ctx, lgd, ccf, recovery):
    ctx.say(ONE_SPREAD)
    book, day, curve = ctx.book, ctx.book.evening, ctx.market.curve
    of = {c["company"]: c for c in book.companies}
    lent, bought = loan_book(ctx, ccf), book.hedges
    value = [loan_mtm(day, curve, x, of[x["company"]]["market_bp"], lgd, recovery) for x in lent]
    held = [pricing.price(day, h, h["market_bp"], recovery, curve)["value"] for h in bought]
    rows = [x | {"name": of[x["company"]]["name"], "spread": of[x["company"]]["market_bp"], "mtm": v, "price": 100 * (1 + v / x["committed"])} for x, v in zip(lent, value)]
    contracts = [{"id": h["hedge"], "company": h["company"], "name": h["name"], "notional": h["notional"], "ends": h["ends"], "coupon": h["coupon"], "spread": h["market_bp"], "value": v} for h, v in zip(bought, held)]
    firms = {k: {"id": k, "name": c["name"], "sector": c["sector"], "loans": 0.0, "cds": 0.0} for k, c in of.items()}
    for x in rows:
        firms[x["company"]]["loans"] += x["mtm"]
    for h in contracts:
        firms[h["company"]]["cds"] += h["value"]
    loans, cds = sum(value), sum(held)
    committed = sum(x["committed"] for x in rows)
    return {"total": loans + cds, "loans": loans, "cds": cds, "price": 100 * (1 + loans / committed), "below": sum(x["mtm"] < 0 for x in rows), "committed": committed, "notional": sum(h["notional"] for h in contracts),
            "sectors": by_sector([x | {"net": x["loans"] + x["cds"]} for x in firms.values()], "net"), "worst": sorted(firms.values(), key=lambda x: x["loans"])[:12], "rows": rows, "contracts": contracts}


BUCKETS = [(1, "Up to 1 year"), (2, "1 to 2"), (3, "2 to 3"), (4, "3 to 4"), (99, "Over 4")]


@defined("cs01", topic="desk", basis="bank",
         settings=(BANK_LGD.but(label="Loan LGD"), BANK_CCF, RECOVERY.but(label="CDS recovery rate"), BANK_DAY))
def cs01(ctx, lgd, ccf, recovery):
    book, day, curve = ctx.book, ctx.book.evening, ctx.market.curve
    ctx.say(ONE_SPREAD)
    rows = {c["company"]: {"id": c["company"], "name": c["name"], "sector": c["sector"], "spread": c["market_bp"], "loans": 0.0, "cds": 0.0, "loanJtd": 0.0, "cdsJtd": 0.0} for c in book.companies}
    buckets = {label: {"id": label, "maturity": label, "loans": 0.0, "cds": 0.0} for _, label in BUCKETS}

    def add(id, ends, side, bp, jump):
        bp *= 1e3
        rows[id][side] += bp
        rows[id]["loanJtd" if side == "loans" else "cdsJtd"] += jump
        buckets[next(label for y, label in BUCKETS if years_left(ctx, ends) <= y)][side] += bp
    for x in loan_book(ctx, ccf):
        s = rows[x["company"]]["spread"]
        now, wider = (loan_mtm(day, curve, x, y, lgd, recovery) for y in (s, s + 1))
        add(x["company"], x["ends_on"], "loans", wider - now, -lgd * (x["drawn"] + x["ccf"] * (x["committed"] - x["drawn"])) - now)
    for h in book.hedges:
        p = pricing.price(day, h, h["market_bp"], recovery, curve)
        add(h["company"], h["ends"], "cds", p["perBp"], p["ifDefaultToday"])
    out = [r | {"net": r["loans"] + r["cds"], "jtd": r["loanJtd"] + r["cdsJtd"]} for r in rows.values()]
    s = lambda k: sum(r[k] for r in out)
    worst = min(out, key=lambda r: r["jtd"])
    return {"net": s("net"), "loans": s("loans"), "cds": s("cds"), "hedged": -s("cds") / s("loans"), "worst": worst["jtd"], "worstName": worst["name"], "jtdHedged": -s("cdsJtd") / s("loanJtd"), "buckets": list(buckets.values()), "sectors": by_sector(out, "net"), "rows": out}


# ---------------------------------------------------------------- hedging one loan
HEDGE = definition("hedgeRatio")
WAYS = {x["id"]: x["name"] for x in HEDGE["methods"]}
INDEXES = ["US investment grade", "US high yield", "Europe", "Europe Crossover"]


def weekly(m, company, path, days):
    """Five-day changes in the company's spread beside the hedge's, ending every day: weeks from one weekday alone give a beta that depends on the weekday.
    Changes are in bp for a spread and returns for equity. A path has (level, contract) by day, and no change runs from one contract to the next."""
    a, (kind, b) = dict(m.spreads(company, days)), path
    both = [d for d in a if d in b]
    weeks = [(i, j) for i, j in zip(both, both[5:]) if b[i][1] == b[j][1]]
    if len(weeks) < 50:
        raise ValueError("fewer than ten weeks in common")
    x = np.array([b[j][0] - b[i][0] if kind == "spread" else b[j][0] / b[i][0] - 1 for i, j in weeks])
    return [j for _, j in weeks], x, np.array([a[j] - a[i] for i, j in weeks]), b[both[-1]][0]


@defined("hedgeRatio", topic="desk",
         settings=(COMPANY, choice(HEDGE, "methods", "method", "Hedge"), Choice("index", "CDS index", INDEXES[0], INDEXES), OTHER.but(label="Proxy"), AMOUNT.but(label="Commitment", start=100), Pct("drawnShare", "Drawn", 0.3, 0, 1), RUNS.but(label="Loan maturity", start=4), Num("margin", "Margin", 125, 0, 1000, 5, "bp"), Num("fee", "Undrawn fee", 25, 0, 200, 1, "bp"), BANK_LGD.but(label="Loan LGD"), BANK_CCF, RECOVERY.but(label="CDS recovery rate"),
                   Num("days", "Regression window", 252, 60, 570, 1, "days", help="Trading days"), Num("move", "Spread move", 50, -300, 1000, 5, "bp", help="For the P&L by accounting basis"), Switch("stage2", "Loan moves to stage 2", False, help="The allowance then covers the lifetime"), DAY))
def hedge_ratio(ctx, company, method, index, other, amount, drawnShare, years, margin, fee, lgd, ccf, recovery, days, move, stage2):
    other = second(ctx, company, other)
    chosen = next(x for x in HEDGE["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']} {chosen['when']}")
    m, names = ctx.market, {k: c["name"] for k, c in ctx.market.companies.items()}
    day, curve, s, ends = m.evening, m.curve, m.levels[company], contract_end(m.evening, 5)
    drawn = amount * drawnShare
    today = date.fromisoformat(day)
    loan = {"ends_on": today.replace(year=today.year + years, day=min(28, today.day)).isoformat(), "committed": amount, "drawn": drawn, "margin_bp": margin, "fee_bp": fee, "ccf": ccf}
    worth = lru_cache(None)(lambda x: loan_mtm(day, curve, loan, x, lgd, recovery))
    cds = lru_cache(None)(lambda x, coupon=100: pricing.price(day, {"hedge": "", "ends": ends, "notional": 1.0, "coupon": coupon}, x, recovery, curve))
    ead = drawn + ccf * (amount - drawn)
    bp, jump = worth(s + 1) - worth(s), -lgd * ead - worth(s)
    own = cds(s)

    # each hedge: its size, and the P&L of one unit for each bp or return
    paths = {"index": (index, ("spread", {r["day"]: (r["spread_bp"], r["end_date"]) for r in m.rows("select day, spread_bp, end_date from swap_index_day where swap_index = ? and known_on <= ? and day >= ?", index, m.day, m.back(days))})), "proxy": (f"{names[other]} CDS", ("spread", {d: (v, None) for d, v in m.spreads(other, days)}))}
    try:
        paths["equity"] = ("short shares", ("return", {d: (v, None) for d, _, v in m.shares(company, days)}))
    except ValueError:
        ctx.say("No share price here, so there is no equity hedge.")
    rows, seen = [], {}
    for k, label in WAYS.items():
        if k in ("jtd", "cs01"):
            n = -jump / own["ifDefaultToday"] if k == "jtd" else -bp / own["perBp"]
            rows.append({"id": k, "label": label, "notional": n, "beta": None, "cs01": 1e3 * (bp + n * own["perBp"]), "jtd": jump + n * own["ifDefaultToday"], "effectiveness": 1 - ((bp + n * own["perBp"]) / bp) ** 2, "correlation": None})
            continue
        if k not in paths:
            continue
        try:
            on, x, y, last = seen[k] = weekly(m, company, paths[k][1], days)
        except ValueError:
            ctx.say(f"{label}: fewer than ten weeks in common.")
            continue
        beta, r = float(np.polyfit(x, y, 1)[0]), corr(x, y)
        if k == "equity":  # short n of shares: a return of x loses n·x, the loan gains bp·beta·x
            n, left = bp * beta, jump + bp * beta
        else:
            n, left = -bp * beta / cds(last, 500 if paths[k][0] in ("US high yield", "Europe Crossover") else 100)["perBp"], jump
        rows.append({"id": k, "label": label, "notional": n, "beta": beta, "cs01": None, "jtd": left, "effectiveness": r * r, "correlation": r})
    mine = next((r for r in rows if r["id"] == method), None)
    if not mine:
        raise ValueError(f"no {WAYS[method].lower()} hedge for {names[company]}: too few prices")
    show = method if method in seen else "index"
    on, x, y, _ = seen[show] if show in seen else next(iter(seen.values()))
    if method not in seen:
        ctx.say(f"The weekly changes are drawn against the {index} index.")
    swing = abs(bp) * float(np.std((seen.get("index") or (on, x, y))[2], ddof=1)) * 1e3

    # large moves, with the two single-name hedges
    size = {r["id"]: r["notional"] for r in rows}
    path = []
    for z in np.linspace(max(5, 0.3 * s), 4 * s, 23).tolist():
        gain, pays = worth(z) - worth(s), cds(z)["value"] - own["value"]
        path += [{"id": f"{z:.0f} {name}", "spread": z, "series": name, "pnl": gain + n * pays} for name, n in (("Unhedged", 0), ("JTD-neutral", size["jtd"]), ("CS01-neutral", size["cs01"]))]

    # one move, on both accounting bases
    basis = method if method in ("jtd", "cs01") else "jtd"
    after = max(1.0, s + move)
    gain, pays = worth(after) - worth(s), size[basis] * (cds(after)["value"] - own["value"])
    held = allowance(ctx, company, after, 2 if stage2 else 1, years, lgd, ead, recovery) - allowance(ctx, company, s, 1, years, lgd, ead, recovery)
    ctx.say(f"P&L by accounting basis is for the {WAYS[basis]} hedge and a move of {after - s:+.0f} bp.")
    accounting = [("Loan, fair value", gain), ("Loan, allowance", -held), ("CDS", pays), ("Economic", gain + pays), ("Reported", pays - held)]
    unit = {"index": "bp for 1 bp of the index", "proxy": "bp for 1 bp of the proxy", "equity": f"{(mine['beta'] or 0) / 100:+.1f} bp for +1% in the shares"}
    return {"company": company, "method": method, "spread": s, "hedgeName": paths[method][0] if method in paths else "5-year CDS", "notional": mine["notional"], "ratio": mine["notional"] / amount, "beta": mine["beta"] if method != "equity" else None, "betaNote": unit.get(method, "own CDS"), "effectiveness": mine["effectiveness"], "loanCs01": 1e3 * bp, "loanJtd": jump, "jtd": mine["jtd"],
            "methods": rows, "left": [{"id": "none", "label": "Unhedged", "volatility": swing}, *({"id": r["id"], "label": r["label"], "volatility": swing * max(0.0, 1 - r["effectiveness"]) ** 0.5} for r in rows)],
            "curve": path, "weeks": [{"id": d, "hedge": a * (100 if show == "equity" else 1), "company": b} for d, a, b in list(zip(on, x.tolist(), y.tolist()))[::-5]], "accounting": [{"id": k, "what": k, "money": v} for k, v in accounting]}


def allowance(ctx, company, spread, stage, years, lgd, ead, recovery):
    """The IFRS 9 allowance with the physical PD in a CDS spread."""
    from ..desk.losses import ecl_allowance
    o = Obligor(ctx, company, recovery, USUAL_PREMIUM)
    o.spread = spread
    return ecl_allowance("ifrs9", stage, [o.pd("cds", "physical", y) for y in range(1, years + 1)], lgd, ead, ctx.market.rate(5))["ecl"]
