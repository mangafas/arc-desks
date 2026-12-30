"""Agency and implied ratings, and how ratings move, as metrics/creditRating.json and transitionMatrix.json define them."""
from datetime import date

from .common import *
from .default import Obligor

RATING = definition("creditRating")
MATRIX = definition("transitionMatrix")
LETTER = ["AAA", "AA", "A", "BBB", "BB", "B", "CCC"]  # Moody's Aaa to Caa-C, in the letters of the others
WHERE = {"moodysUs": "us", "moodysEurope": "europe", "moodysJapan": "japan"}
TOP = len(LETTERS) - 1


def letter(step):
    """Which of LETTER a rating step is in."""
    return 0 if step == 0 else min(6, 1 + (step - 1) // 3)


# ---------------------------------------------------------------- one company's rating
def cutoffs(ctx, mapping, pds, classes):
    """[(class, median or historical PD)] that the mapping places PDs between."""
    if mapping == "defaultRates":
        return list(zip(LETTER[1:], bohn("transitions")([5], table="us")["defaultBy"]["5"][1:]))
    by = {k: median(v) for k in LETTER if len(v := [p for id, p in pds.items() if classes.get(id) == k]) >= 3}
    rising = []
    for k, v in by.items():
        if not rising or v > rising[-1][1]:
            rising.append((k, v))
        else:
            ctx.say(f"The median PD of {k} is no higher than that of {rising[-1][0]}, so no PD maps to {k}.")
    return rising


@defined("creditRating", topic="credit",
         settings=(COMPANY, choice(RATING, "methods", "mapping", "Mapping"), Choice("pdMethod", "PD", "cds", [("cds", "CDS-implied"), ("bsm", "Black-Scholes-Merton (BSM)"), ("blackCox", "Black-Cox (first passage)")], help="Five-year physical PD, as on the Probability of default card"), DAY))
def credit_rating(ctx, company, mapping, pdMethod):
    chosen = next(x for x in RATING["methods"] if x["id"] == mapping)
    m = ctx.market
    ctx.say(f"{chosen['name']}: {chosen['how']} {chosen['when']}")
    last, pds, left = latest_ratings(ctx), {}, []
    for id in m.levels:
        try:
            pds[id] = Obligor(ctx, id, RECOVERY.start, USUAL_PREMIUM).pd(pdMethod, "physical", 5)
        except ValueError:
            left.append(id)
    if company not in pds:
        raise ValueError(f"no such PD for {company}. Choose the CDS-implied one")
    if left:
        ctx.say(f"No PD by this method for {len(left)} companies: {', '.join(left)}.")
    classes = {k: LETTER[letter(r["step"])] for k, r in last.items()}
    ids = list(pds)
    if mapping == "population":
        shares = [(k, sum(classes.get(i) == k for i in ids)) for k in LETTER]
        got, table = bohn("pd_to_rating")([pds[i] for i in ids], shares=[s for s in shares if s[1]])["ratings"], {}
    else:
        table = cutoffs(ctx, mapping, pds, classes)
        got, table = bohn("pd_to_rating")([pds[i] for i in ids], table)["ratings"], dict(table)
    implied = dict(zip(ids, got))
    rows = [{"id": i, "name": m.companies[i]["name"], "sector": m.companies[i]["sector"], "agency": last[i]["rating"] if i in last else None, "implied": implied[i], "gap": LETTER.index(implied[i]) - LETTER.index(classes[i]) if i in last else None, "pd": pds[i], "spread": m.levels[i]} for i in ids]
    mine = next(r for r in rows if r["id"] == company)
    actions, path = rating_actions(ctx, company)
    both = [r for r in rows if r["gap"] is not None]
    seen = {}
    for r in both:
        seen[classes[r["id"]], r["implied"]] = seen.get((classes[r["id"]], r["implied"]), 0) + 1
    known = company in last
    names = {"cds": "from its CDS spread", "bsm": "from its BSM PD", "blackCox": "from its Black-Cox PD"}
    return {"company": company, "mapping": mapping, "agency": last[company]["rating"] if known else "None", "by": last[company]["by"] if known else None, "since": month(last[company]["asOf"]) if known else None, "implied": implied[company], "pd": pds[company], "pdName": names[pdMethod], "gap": mine["gap"],
            "both": len(both), "agree": sum(abs(r["gap"]) <= 1 for r in both) / len(both), "path": path, "actions": actions,
            "counts": [{"id": f"{a} {b}", "agency": a, "implied": b, "count": seen.get((a, b), 0)} for a in LETTER[1:] for b in LETTER[1:]],
            "mapping": [{"id": k, "rating": k, "pd": table.get(k), "count": got.count(k), "agency": sum(classes.get(i) == k for i in ids)} for k in LETTER[1:]], "rows": rows}


def rating_actions(ctx, company):
    """What each agency said of one company, and the notches above C it stood at from one word to the next."""
    said_by = {"Egan-Jones": ([(r["about_on"], r["rating"], r["step"], r["action"].capitalize()) for r in rating_rows(ctx, withdrawn=True) if r["company"] == company], ratings_end(ctx))}
    for r in filed_ratings(ctx):
        if r["company"] == company:
            rows = said_by.setdefault(r["agency"], ([], ctx.market.evening))[0]
            was = rows[-1][2] if rows else None
            rows.append((r["known_on"], r["rating"], r["step"], "First seen in a filing" if was is None else "Unchanged" if r["step"] == was else "Downgrade" if r["step"] > was else "Upgrade"))
    actions, path = [], []
    for agency, (rows, end) in said_by.items():
        for (day, rating, step, action), after in zip(rows, [*rows[1:], None]):
            actions.append({"id": str(len(actions)), "day": day, "agency": agency, "rating": rating, "action": action})
            for d in dict.fromkeys((day, _day_before(after[0]) if after else end)):  # held until the day before the next word
                if step is not None and day <= d:
                    path.append({"id": str(len(path)), "day": d, "agency": agency, "level": TOP - step, "rating": rating})
    return actions, path


def _day_before(day):
    from datetime import timedelta
    return (date.fromisoformat(day) - timedelta(1)).isoformat()


# ---------------------------------------------------------------- how ratings move
def rated_spells(ctx):
    """{company: [(day, class or None)]} from Egan-Jones, one entry for each change of class. None is withdrawn."""
    out = {}
    for r in rating_rows(ctx, withdrawn=True):
        c = None if r["step"] is None else letter(r["step"])
        path = out.setdefault(r["company"], [])
        if path and path[-1][0] == r["about_on"]:
            path.pop()
        if not path or path[-1][1] != c:
            path.append((r["about_on"], c))
    return out


def by_generator(ctx, horizon):
    """The matrix from moves over time at risk. A withdrawal ends the time and is no move."""
    end, t = ratings_end(ctx), lambda d: date.fromisoformat(d).toordinal() / 365.25
    histories, time = [], np.zeros(7)
    for path in rated_spells(ctx).values():
        run = []
        for (a, c), (b, after) in zip(path, [*path[1:], (end, None)]):
            if c is None:
                continue
            run.append([t(a), c])
            time[c] += t(b) - t(a)
            if after is None:
                histories.append({"states": run, "end": t(b)})
                run = []
    return np.array(bohn("transitions")([horizon], histories=histories, size=8)["matrix"]), time


def by_cohort(ctx, horizon):
    end = ratings_end(ctx)
    count, starts = np.zeros((7, 7)), np.zeros(7)
    for y in range(2020, int(end[:4]) + 1):
        a, b = f"{y}-01-01", min(f"{y + 1}-01-01", end)
        if (date.fromisoformat(b) - date.fromisoformat(a)).days < 350:
            continue
        for path in rated_spells(ctx).values():
            at = lambda d: next((c for day, c in reversed(path) if day <= d), None)
            if at(a) is None:
                continue
            starts[at(a)] += 1 if at(b) is not None else 0.5
            if at(b) is not None:
                count[at(a), at(b)] += 1
    one = np.divide(count, starts[:, None], out=np.zeros_like(count), where=starts[:, None] > 0)
    for i in range(7):  # the half of a withdrawn issuer that stayed at risk is taken to have stayed
        one[i, i] += 1 - one[i].sum()
    full = np.eye(8)
    full[:7, :7] = one
    return np.linalg.matrix_power(full, horizon), starts


@defined("transitionMatrix", topic="credit",
         settings=(choice(MATRIX, "methods", "method", "Matrix"), Num("horizon", "Horizon", 1, 1, 10, 1, "years"), Choice("rating", "Starting rating", "BBB", LETTER), Num("maturity", "Loan maturity", 5, 2, 10, 1, "years", help="For the cost of migration"), RECOVERY.but(label="Recovery rate"), DAY))
def transition_matrix(ctx, method, horizon, rating, maturity, recovery):
    chosen = next(x for x in MATRIX["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']} {chosen['when']}")
    behind = None
    if method in WHERE:
        at = lambda t: np.array(bohn("transitions")([t], table=WHERE[method])["matrix"])
    else:
        at = lambda t: {"generator": by_generator, "cohort": by_cohort}[method](ctx, t)[0]
        behind = {"generator": by_generator, "cohort": by_cohort}[method](ctx, 1)[1]
        if not behind[LETTER.index(rating)]:
            raise ValueError(f"no company here was rated {rating} by Egan-Jones. Choose another starting rating, or a Moody's matrix")
    m, one, to = at(horizon), at(1), [*LETTER, "Default"]
    seen = [i for i in range(7) if behind is None or behind[i]]
    defaults = bool(one[:7, 7].any())
    if not defaults:
        ctx.say("No issuer defaulted in this sample, so the expected loss and UL of the loan hold migration only.")
    summary = [{"id": LETTER[i], "rating": LETTER[i], "up": m[i, :i].sum(), "stay": m[i, i], "down": m[i, i + 1:7].sum(), "default": m[i, 7] if defaults else None, "behind": behind[i] if behind is not None else None} for i in seen]
    mine = next(r for r in summary if r["rating"] == rating)
    k, rate = LETTER.index(rating), ctx.market.rate(maturity)
    s = [ctx.market.last(BOND_INDEX[r]) / 100 for r in LETTER]
    worth = [math.exp(rate + s[k]) * math.exp((s[k] - x) * (maturity - 1)) for x in s]
    r = bohn("migration_value")(1.0, [{"probability": p, "value": v} for p, v in zip(one[k, :7], worth)], one[k, 7], 1 - recovery, rate)
    values = [{"id": n, "rating": n, "probability": p, "spread": 1e4 * x, "value": v / worth[k] - 1} for n, p, x, v in zip(LETTER, one[k], s, worth)]
    if defaults:
        values.append({"id": "Default", "rating": "Default", "probability": one[k, 7], "spread": None, "value": recovery / worth[k] - 1})
    return {"method": method, "horizon": horizon, "maturity": maturity, **{x: mine[x] for x in ("rating", "up", "stay", "down", "default", "behind")}, "defaults": defaults, "expectedLoss": r["expectedLoss"], "unexpectedLoss": r["unexpectedLoss"], "fromMigration": r["varianceFromMigration"],
            "rows": [{"id": f"{LETTER[i]} {b}", "from": LETTER[i], "to": b, "probability": m[i, j]} for i in seen for j, b in enumerate(to) if (j < 7 or defaults) and (j in seen or j == 7)],
            "path": [{"id": f"{n} {t}", "rating": n, "years": t, "pd": x[i, 7]} for t in range(1, 11) for x in [at(t)] for i, n in enumerate(LETTER)] if defaults else [], "values": values}
