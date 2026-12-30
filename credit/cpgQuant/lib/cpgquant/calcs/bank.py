"""The bank's loan book as the loss and capital metrics see it: EAD, CDS cover, LGD and the PD of each obligor."""
from ..data import ENDS
from .common import *
from .default import METRIC as PD_METRIC, NAMES as PD_METHODS, Obligor

PD_METHOD = choice(PD_METRIC, "methods", "pdMethod", "PD method", help="The methods of Probability of default")
MEASURE = Choice("measure", "PD measure", "physical", [("physical", "Physical"), ("riskNeutral", "Risk-neutral")])
BANK_LGD = LGD.but(label="LGD")
BANK_CCF = CCF.but(label="CCF", help="Share of the undrawn commitment drawn by default")
LOANS = f"select d.loan, d.company, l.kind = 'letters of credit' as letters, d.committed_m as committed, d.drawn_m as drawn, d.undrawn_m as undrawn, d.sold_open_m as sold, (julianday({ENDS}) - julianday(d.day)) / 365.25 as years from loan_day d join loan l using(loan) where d.day = ? and d.committed_m > 0 order by d.loan"


def obligors(ctx, recovery=0.4):
    return {c["company"]: Obligor(ctx, c["company"], recovery, USUAL_PREMIUM) for c in ctx.book.companies}


def pd_of(o, method, measure, horizon=1):
    """(PD, whether the method gave it). Without one, the CDS-implied PD."""
    try:
        return o.pd(method, measure, horizon), True
    except ValueError:
        return o.pd("cds", measure, horizon), False


def positions(ctx, pdMethod="cds", measure="physical", lgd=0.6, ccf=0.4, recovery=0.4, firms=None):
    """One row per obligor. `loss` is what its default costs after the CDS pays, `grossLoss` before."""
    firms, out, stood_in = firms or obligors(ctx, recovery), [], []
    lent = {}
    for x in loans(ctx, ccf):
        lent.setdefault(x["company"], []).append(x)
    for n in ctx.book.companies:
        id, own = n["company"], lent.get(n["company"], [])
        pd, given = pd_of(firms[id], pdMethod, measure)
        stood_in += [] if given else [id]
        ead = sum(x["ead"] for x in own)
        out.append({"id": id, "name": n["name"], "sector": n["sector"], "grade": n["grade"], "spread": firms[id].spread, "pd": pd, "ead": ead, "cds": n["protection"], "grossLoss": lgd * ead, "loss": max(lgd * ead - (1 - recovery) * n["protection"], 0.0),
                    "committed": sum(x["committed"] for x in own), "drawn": sum(x["drawn"] for x in own)})
    if stood_in:
        ctx.say(f"No {PD_METHODS[pdMethod]} PD for {len(stood_in)} of {len(out)} obligors, so theirs is CDS-implied: {', '.join(stood_in)}.")
    return out


def loans(ctx, ccf):
    """Each loan with its EAD: letters of credit in full, and the share already sold gone."""
    return [x | {"ead": (x["drawn"] + (1 if x["letters"] else ccf) * x["undrawn"]) * (1 - x["sold"] / x["committed"])} for x in ctx.book.data.rows(LOANS, ctx.book.evening)]


def by_sector(rows, *keys):
    out = {}
    for r in rows:
        s = out.setdefault(r["sector"], {"id": r["sector"], "sector": r["sector"], **dict.fromkeys(keys, 0.0)})
        for k in keys:
            s[k] += r[k]
    return sorted(out.values(), key=lambda s: -s[keys[0]])


EL_METRIC = definition("expectedLoss")
EL_METHODS = {x["id"]: x["name"] for x in EL_METRIC["methods"]}


@defined("expectedLoss", topic="loss", basis="bank",
         settings=(choice(EL_METRIC, "methods", "method", "Method"), PD_METHOD, MEASURE, BANK_LGD, BANK_CCF, RECOVERY.but(label="CDS recovery rate", help="Sets the CDS payout and the CDS-implied PD"),
                   Num("sicr", "Stage 2 when the CDS spread is up by", 2, 1.1, 10, 0.1, "times", help="IFRS 9: significant increase in credit risk"), BANK_DAY))
def expected_loss(ctx, method, pdMethod, measure, lgd, ccf, recovery, sicr):
    from ..desk.losses import ecl_allowance
    firms = obligors(ctx, recovery)
    rows = positions(ctx, pdMethod, measure, lgd, ccf, recovery, firms)
    rate = ctx.market.rate(5)
    first = {r["company"]: r["s"] for r in ctx.book.data.rows("select company, spread_bp s from spread_day where day = (select min(day) from portfolio_day)")}
    now = {c["company"]: c["market_bp"] for c in ctx.book.companies}
    stage = {r["id"]: 2 if now[r["id"]] >= sicr * first.get(r["id"], math.inf) else 1 for r in rows}
    ecl = {k: dict.fromkeys(stage, 0.0) for k in ("ifrs9", "cecl")}
    known = {}

    def cumulative(id, years):
        if (id, years) not in known:  # PDs run in whole years. Within a year the hazard is constant
            low = known.setdefault((id, math.floor(years)), pd_of(firms[id], pdMethod, measure, math.floor(years))[0] if years >= 1 else 0.0)
            high = known.setdefault((id, math.ceil(years)), pd_of(firms[id], pdMethod, measure, math.ceil(years))[0])
            known[id, years] = -math.expm1(np.interp(years, [math.floor(years), math.ceil(years)], [math.log1p(-low), math.log1p(-high)]))
        return known[id, years]
    for x in loans(ctx, ccf):
        T = min(max(0.1, x["years"]), 10)
        pds = [cumulative(x["company"], t) for t in (*range(1, math.ceil(T)), T)]
        for k, s in (("ifrs9", stage[x["company"]]), ("cecl", 1)):
            ecl[k][x["company"]] += ecl_allowance(k, s, pds, lgd, x["ead"], rate)["ecl"]
    each = {"net": lambda r: r["pd"] * r["loss"], "gross": lambda r: r["pd"] * r["grossLoss"], "ifrs9": lambda r: ecl["ifrs9"][r["id"]], "cecl": lambda r: ecl["cecl"][r["id"]]}
    totals = [{"id": k, "label": v, "expectedLoss": sum(map(each[k], rows))} for k, v in EL_METHODS.items()]

    def pds():
        for k, v in PD_METHODS.items():
            of = [(pd_of(firms[r["id"]], k, measure), r["loss"]) for r in rows]
            got = sum(g for (_, g), _ in of)
            yield {"id": k, "label": v + (f", {got} of {len(of)} obligors" if got < len(of) else ""), "expectedLoss": sum(p * x for (p, _), x in of)}
    for r in rows:
        r["expectedLoss"] = each[method](r)
        r["rate"] = 1e4 * r["expectedLoss"] / r["ead"] if r["ead"] else None
        r["stage"] = stage[r["id"]]
    s = lambda k: sum(r[k] for r in rows)
    ead, kept = s("ead"), sum(x["drawn"] * (1 - x["sold"] / x["committed"]) for x in loans(ctx, ccf))
    path = [("Drawn", "EAD", kept), ("Undrawn, drawn by default", "EAD", ead - kept), ("EAD", "Recovered", (1 - lgd) * ead), ("EAD", "Paid by CDS", s("grossLoss") - s("loss")), ("EAD", "Lost", s("loss"))]
    chosen = next(x for x in EL_METRIC["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']}")
    return Parts({"method": method, "pdName": PD_METHODS[pdMethod], "expectedLoss": s("expectedLoss"), "rate": 1e4 * s("expectedLoss") / ead, "ead": ead, "committed": s("committed"), "pd": sum(r["pd"] * r["ead"] for r in rows) / ead, "stage2": sum(v == 2 for v in stage.values()),
            "methods": totals, "pds": lambda: list(pds()), "path": [{"from": a, "to": b, "value": v} for a, b, v in path], "sectors": by_sector(rows, "expectedLoss"), "rows": rows})
