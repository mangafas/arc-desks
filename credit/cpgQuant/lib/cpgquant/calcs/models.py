"""Downgrade models and the validation of PDs, as metrics/downgradeProbability.json, accuracyRatio.json and pdCalibration.json define them."""
from .bank import MEASURE, PD_METHOD, positions
from .common import *
from .correlation import default_counts

DOWNGRADE = definition("downgradeProbability")
RANKING = definition("accuracyRatio")
CALIBRATION = definition("pdCalibration")
FACTORS = {"rating": "Rating (notches below AAA)", "volatility": "Equity volatility", "equityReturn": "One-year equity return", "leverage": "Liabilities / assets", "earnings": "EBIT / assets", "dd": "Distance to default"}
SHOWS = {"rating": ("num", 0), "dd": ("num", 1)}
SETS = {"core": ("Rating, volatility, return, EBIT", ("rating", "volatility", "equityReturn", "earnings")), "dd": ("Distance to default", ("dd",)), "volatility": ("Equity volatility", ("volatility",)), "rating": ("Rating", ("rating",)),
        "equity": ("Volatility, return", ("volatility", "equityReturn")), "all": ("All six factors", tuple(FACTORS))}
MODEL = Choice("factors", "Factors", "core", [(k, name) for k, (name, _) in SETS.items()])
NOTCHES = Num("notches", "Downgrade of at least", 1, 1, 4, 1, "notches")
RISKIER = {"rating": 1, "volatility": 1, "equityReturn": -1, "leverage": 1, "earnings": -1, "dd": -1}  # the direction of each factor on its own


def facts(m, id):
    """The factors of one company other than its rating, from what a market knew."""
    f = m.firm(id)
    a = f["accounts"]
    if a["ebit"] is None or not a["assets"]:
        raise ValueError(f"no EBIT for {id}")
    s = structural(f, m.rate(1))
    return {"volatility": f["equityVolatility"], "equityReturn": math.expm1(sum(m.returns(id, 252).values())), "leverage": f["liabilities"] / a["assets"], "earnings": a["ebit"] / a["assets"],
            "dd": bohn("distance_to_default")(s["assetValue"], s["assetVolatility"], m.rate(1) + USUAL_PREMIUM * s["assetVolatility"], 1, defaultPoint=f["defaultPoint"])["dd"]}


_seen = {}


def panel(ctx, notches):
    """One row per company per year-end: what was known then, and whether its rating was cut within the year after."""
    by, out, end = {}, [], ratings_end(ctx)
    for r in rating_rows(ctx, withdrawn=True):
        by.setdefault(r["company"], []).append((r["about_on"], r["step"]))
    filed = filings(ctx.market)
    for year in range(2019, int(end[:4])):
        day, stop = f"{year}-12-31", f"{year + 1}-12-31"
        if stop[:7] > end[:7]:  # part of the year after is not published yet
            continue
        m = Evening(ctx.market, day, filed, {})
        for id, path in sorted(by.items()):
            now = [s for d, s in path if d <= day]
            if not now or now[-1] is None:
                continue
            after = [s for d, s in path if day < d <= stop]
            event = any(s is not None and s >= now[-1] + notches for s in after)
            if None in after and not event:
                continue  # withdrawn during the year: nobody knows
            key = str(m.path), id, day
            if key not in _seen:
                try:
                    _seen[key] = facts(m, id)
                except ValueError:
                    _seen[key] = None
            if _seen[key]:
                out.append({"company": id, "year": year, "rating": now[-1], "event": int(event), **_seen[key]})
    if sum(r["event"] for r in out) < 10:
        raise ValueError(f"only {sum(r['event'] for r in out)} downgrades in the sample. Choose a later day or fewer notches")
    return out


def standardizer(rows, names):
    """Winsorized at 2% and 98%, less the mean, over the standard deviation, all taken from these rows."""
    at = {}
    for n in names:
        v = np.array([r[n] for r in rows])
        low, high = np.quantile(v, [0.02, 0.98])
        w = np.clip(v, low, high)
        at[n] = low, high, float(w.mean()), float(w.std(ddof=1))
    return lambda r: {n: float((min(max(r[n], low), high) - mean) / sd) for n, (low, high, mean, sd) in at.items()}


def fit_model(rows, names, link="logit", predict=()):
    """A model fitted to rows, and its probabilities for those rows and then for others."""
    use = standardizer(rows, names)
    x = [use(r) for r in rows]
    fit = bohn("default_model")({n: [r[n] for r in x] for n in names}, [r["event"] for r in rows], [r["company"] for r in rows], link=link, predict=x + [use(r) for r in predict])
    return fit, use, fit["predictions"][:len(rows)], fit["predictions"][len(rows):]


def survived(ctx, notches):
    """Share of issuers not yet downgraded, by quarters since the first rating seen."""
    from datetime import date
    end, t, by, groups = ratings_end(ctx), lambda d: date.fromisoformat(d).toordinal() / 365.25, {}, {}
    for r in rating_rows(ctx, withdrawn=True):
        by.setdefault(r["company"], []).append(r)
    for p in by.values():
        if p[0]["step"] is None:
            continue
        hit = next((r for r in p if r["step"] is None or r["step"] >= p[0]["step"] + notches), None)
        span = t(hit["about_on"] if hit else end) - t(p[0]["about_on"])
        if span > 0:
            groups.setdefault("Investment grade" if p[0]["step"] <= 9 else "High yield", []).append((span, int(hit is not None and hit["step"] is not None)))
    at = [x / 4 for x in range(24)]
    out = []
    for label, v in sorted(groups.items(), reverse=True):
        s = bohn("survival")([a for a, _ in v], [b for _, b in v], at=at)["surviving"]
        out += [{"id": f"{label} {x}", "group": label, "years": x, "left": s[str(x)]} for x in at]
    return out


@defined("downgradeProbability", topic="credit",
         settings=(COMPANY, choice(DOWNGRADE, "methods", "method", "Model"), MODEL, NOTCHES, Pct("baseRate", "Base rate", None, 0.01, 0.6, help="Empty keeps the downgrade rate of the sample"), DAY))
def downgrade_probability(ctx, company, method, factors, notches, baseRate):
    chosen = next(x for x in DOWNGRADE["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']} {chosen['when']}")
    names, m, last = SETS[factors][1], ctx.market, egan_jones_ratings(ctx)
    ctx.say("The rating stays Egan-Jones's here, because the model is fitted to its downgrades.")
    rows = panel(ctx, notches)
    hits = [r["event"] for r in rows]
    now, left = [], []
    for id in m.companies:
        try:
            now.append({"id": id, **facts(m, id), "rating": last[id]["step"]})
        except (ValueError, KeyError):
            left.append(id)
    if company not in {r["id"] for r in now}:
        raise ValueError(f"{company} has no Egan-Jones rating, share price or accounts to put in the model")
    ctx.say(f"No rating, share price or accounts for {len(left)} of {len(m.companies)} companies: {', '.join(left)}.")
    fit, use, _, p = fit_model(rows, names, method, now)
    rate = sum(hits) / len(hits)
    adjust = (lambda v: bohn("base_rate")([v], rate, baseRate)["bayes"][0]) if baseRate else (lambda v: v)
    mine = next(r for r in now if r["id"] == company)
    d = bohn("drivers")(fit["intercept"], {n: fit["factors"][n]["coefficient"] for n in names}, use(mine), dict.fromkeys(names, 0.0), link=method)
    table = sorted(({"id": r["id"], "name": m.companies[r["id"]]["name"], "sector": m.companies[r["id"]]["sector"], "spread": m.levels[r["id"]], "agency": last[r["id"]]["rating"], "probability": adjust(q), **{k: r[k] for k in FACTORS}} for r, q in zip(now, p)), key=lambda r: -r["probability"])
    own = next(r for r in table if r["id"] == company)
    selection = []
    for key, (label, some) in SETS.items():
        q = fit_model(rows, some, method)[2]
        ll = bohn("likelihood")({key: [[a, 1, b] for a, b in zip(q, hits)]})[key]["logLikelihood"]
        selection.append({"id": key, "model": label, "logLikelihood": ll, "aic": 2 * (len(some) + 1) - 2 * ll})
    best = min(r["aic"] for r in selection)
    univariate = []
    for n, label in FACTORS.items():
        r = bohn("factor_curve")([0], [r[n] for r in rows], hits, 5)
        univariate += [{"id": f"{n} {i + 1}", "factor": label, "quintile": i + 1, "rate": v} for i, v in enumerate(r["bucketRates"])]
    in_year = {y: sum(r["event"] for r in rows if r["year"] == y) for y in {r["year"] for r in rows}}
    worst = max(in_year, key=in_year.get)
    scale = lambda n, v: 100 * v if SHOWS.get(n) is None else v
    label = lambda n: FACTORS[n] + ("" if n in SHOWS else ", %")
    return {"company": company, "method": method, "probability": own["probability"], "average": adjust(d["typicalPd"]), "rank": 1 + table.index(own), "events": sum(hits), "issuerYears": len(rows), "from": min(in_year) + 1, "to": max(in_year) + 1, "sampleRate": rate, "worstYear": worst + 1, "worstShare": in_year[worst] / sum(hits),
            "drivers": [{"id": n, "factor": FACTORS[n], "push": adjust(d["pd"]) - adjust(d["pd"] - d["fromFirm"][n])} for n in names],
            "coefficients": [{"id": n, "factor": label(n), "coefficient": f["coefficient"], "error": f["error"] * math.sqrt(f["chi2"] / f["chi2PerFirm"]), "t": math.copysign(math.sqrt(f["chi2PerFirm"]), f["coefficient"]), "vif": f["vif"], "own": scale(n, mine[n]), "mean": scale(n, float(np.mean([r[n] for r in rows])))} for n, f in fit["factors"].items()],
            "selection": [r | {"behind": r["aic"] - best} for r in selection], "univariate": univariate, "survival": survived(ctx, notches), "rows": table}


# ---------------------------------------------------------------- how well it ranks
def out_of_time(rows, names, link="logit"):
    """[(row, probability)] with each year predicted by a model fitted to the years before it."""
    years, out = sorted({r["year"] for r in rows}), []
    for y in years:
        past = [r for r in rows if r["year"] < y]
        if sum(r["event"] for r in past) >= 5 * len(names) and len({r["year"] for r in past}) >= 2:
            test = [r for r in rows if r["year"] == y]
            out += zip(test, fit_model(past, names, link, test)[3])
    if len({r["event"] for r, _ in out}) < 2 or sum(r["event"] for r, _ in out) < 5:
        raise ValueError("too few downgrades to test on. Use fewer factors or notches, or the in-sample method")
    return out


def roc(score, hit):
    order = np.argsort(-np.asarray(score), kind="stable")
    d = np.asarray(hit)[order]
    return np.r_[0, np.cumsum(1 - d) / (1 - d).sum()], np.r_[0, np.cumsum(d) / d.sum()]


@defined("accuracyRatio", topic="credit",
         settings=(choice(RANKING, "methods", "method", "Sample"), MODEL, Choice("benchmark", "Benchmark", "dd", list(FACTORS.items())), NOTCHES, Num("costRatio", "Cost of a miss / cost of a wrong refusal", 10, 0.5, 50, 0.5), DAY))
def accuracy_ratio(ctx, method, factors, benchmark, notches, costRatio):
    chosen = next(x for x in RANKING["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']} {chosen['when']}")
    names, rows = SETS[factors][1], panel(ctx, notches)
    got = out_of_time(rows, names) if method == "walkForward" else list(zip(rows, fit_model(rows, names)[2]))
    test, p = [r for r, _ in got], [float(q) for _, q in got]
    hit = [r["event"] for r in test]
    single = {k: [RISKIER[k] * r[k] for r in test] for k in FACTORS}
    r = bohn("power")(p, hit, single[benchmark])
    a, b = r["model"]["auc"], r["other"]["auc"]
    scores = [{"id": "model", "score": "Model", **_ar(r["model"])}] + [{"id": k, "score": n, **_ar(bohn("power")(single[k], hit)["model"])} for k, n in FACTORS.items()]
    curve = []
    for label, s in (("Model", p), (FACTORS[benchmark], single[benchmark])):
        x, y = roc(s, hit)
        curve += [{"id": f"{label} {i}", "series": label, "false": float(u), "true": float(v)} for i, (u, v) in enumerate(zip(x, y)) if i == 0 or i == len(x) - 1 or x[i + 1] != u]
    curve += [{"id": f"Random {v}", "series": "Random", "false": v, "true": v} for v in (0.0, 1.0)]
    rate = sum(hit) / len(hit)
    x, y = roc(p, hit)
    best = bohn("lending_cutoff")(rate, costRatio, 0, list(zip(x.tolist(), y.tolist())), costRefused=1)["cutoff"]
    tie = float(np.corrcoef(p, single[benchmark])[0, 1])
    return {"method": method, "benchmark": benchmark, "ar": r["model"]["accuracyRatio"], "interval": r["model"]["accuracyRatioInterval"], "auc": a, "benchmarkAr": r["other"]["accuracyRatio"], "verdict": "Significant" if r["difference"]["clear"] else "Not significant", "tested": sum(hit), "issuerYears": len(hit),
            "needed": bohn("auc_sample")(a, b, tie, 0.95, precision=abs(a - b))["mostDefaultsNeeded"] if abs(a - b) > 1e-3 else None, "curve": curve, "scores": scores,
            "refused": best["allRefused"], "typeI": 1 - best["defaultsCaught"], "typeII": best["goodRefused"], "precision": rate * best["defaultsCaught"] / best["allRefused"] if best["allRefused"] else None,
            "cost": [{"id": str(i), "refused": float((1 - rate) * u + rate * v), "cost": float((1 - rate) * u + rate * costRatio * (1 - v))} for i, (u, v) in enumerate(zip(x, y))][::max(1, len(x) // 80)],
            "years": [{"id": str(t), "year": str(t + 1), "expected": sum(q for r, q in got if r["year"] == t), "actual": sum(r["event"] for r in test if r["year"] == t)} for t in sorted({r["year"] for r in test})]}


def _ar(s):
    return {"ar": s["accuracyRatio"], "low": s["accuracyRatioInterval"][0], "high": s["accuracyRatioInterval"][1]}


# ---------------------------------------------------------------- whether the level is right
@defined("pdCalibration", topic="credit", basis="bank",
         settings=(PD_METHOD, MEASURE, choice(CALIBRATION, "methods", "method", "Method"), Pct("correlation", "Asset correlation", 0.2, 0.01, 0.6), Num("defaults", "Observed defaults", 0, 0, 20, 1, help="In one year, counted in the weakest grades. The bank's records show none"), Pct("confidence", "Confidence", 0.95, 0.5, 0.999, 0.005), BANK_DAY))
def pd_calibration(ctx, pdMethod, measure, method, correlation, defaults, confidence):
    from scipy.special import ndtri
    chosen = next(x for x in CALIBRATION["methods"] if x["id"] == method)
    ctx.say(f"{chosen['name']}: {chosen['how']} {chosen['when']}")
    rows = positions(ctx, pdMethod, measure)
    p, n = np.array([r["pd"] for r in rows]), len(rows)
    used = correlation if method == "oneFactor" else 0
    of = {}
    for r in rows:
        of.setdefault(r["grade"], []).append(r["pd"])
    order, left, seen = sorted(of), int(defaults), {}
    for g in reversed(order):
        seen[g] = min(left, len(of[g]))
        left -= seen[g]
    bounds = bohn("prudent_pds")([[str(g), len(of[g]), seen[g]] for g in order], used, confidence)["grades"]
    grades = [{"id": str(g), "grade": f"Grade {g}", "obligors": len(of[g]), "pd": float(np.mean(of[g])), "expected": float(sum(of[g])), "observed": seen[g], "pooled": b["pooledFirms"], "bound": b["upperBound"], "verdict": "Within" if np.mean(of[g]) <= b["upperBound"] else "Above"} for g, b in zip(order, bounds)]
    # probabilities of each count, as many as matter
    chance = {"One-factor": default_counts(p, correlation), "Binomial": default_counts(p, 0.0)}
    mine = chance["One-factor" if used else "Binomial"]
    below = np.cumsum(mine)
    average, tail = float(p.mean()), float(below[min(int(defaults), n)])
    more = 1 - float(below[int(defaults) - 1]) if defaults else 1.0
    bound = bohn("prudent_pds")([["all", n, int(defaults)]], used, confidence)["grades"][0]["upperBound"]
    verdict = "Too high" if tail < 1 - confidence else "Too low" if more < 1 - confidence else "Not rejected"
    shock = (ndtri(average) - math.sqrt(1 - correlation) * ndtri(max(defaults, 0.5) / n)) / math.sqrt(correlation)
    if not defaults:
        ctx.say("With no defaults the implied shock is worked out at half a default.")
    end = next((k for k in range(2, n) if all(c[k] < 0.002 for c in chance.values())), n)
    sizes = (10, 25, 50, 75, 100, 150, 200, 300, 500, 750, 1000)
    return {"pdMethod": pdMethod, "method": method, "confidence": confidence, "obligors": n, "averagePd": average, "expected": float(p.sum()), "observed": int(defaults), "typical": int(np.searchsorted(below, 0.5)), "tail": tail, "bound": bound, "verdict": verdict, "shock": float(shock),
            "counts": [{"id": f"{k} {s}", "defaults": str(k), "series": s, "probability": float(c[k])} for k in range(min(end, 21)) for s, c in chance.items()], "grades": grades,
            "curve": [{"id": f"{c} {k}", "correlation": f"Correlation {100 * c:g}%", "obligors": k, "bound": bohn("zero_defaults")(k, c, confidence)["upperBound"]} for c in (0, correlation) for k in sizes]}
