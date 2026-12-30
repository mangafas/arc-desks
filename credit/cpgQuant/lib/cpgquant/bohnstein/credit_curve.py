import statistics


def credit_curve(quotes, order, fewest=3):
    cells = {}
    for cohort, tenor, s in quotes:
        cells.setdefault((cohort, tenor), []).append(s)
    tenors = sorted({t for _, t in cells})
    curves = {c: {} for c in order}
    thin = []
    for (c, t), v in cells.items():
        if len(v) < fewest:
            thin.append([c, t, len(v)])
        else:
            curves[c][t] = (statistics.median(v), len(v))
    crossings, repaired = [], {c: {} for c in order}
    for t in tenors:
        have = [c for c in order if t in curves[c]]
        crossings += [[a, b, t] for a, b in zip(have, have[1:]) if curves[a][t][0] > curves[b][t][0]]
        blocks = []
        for c in have:
            s, n = curves[c][t]
            blocks.append([s, n, [c]])
            while len(blocks) > 1 and blocks[-2][0] > blocks[-1][0]:
                s2, n2, c2 = blocks.pop()
                s1, n1, c1 = blocks.pop()
                blocks.append([(s1 * n1 + s2 * n2) / (n1 + n2), n1 + n2, c1 + c2])
        for s, _, cs in blocks:
            for c in cs:
                repaired[c][str(t)] = s
    return {"medians": {c: {str(t): v[0] for t, v in sorted(p.items())} for c, p in curves.items()}, "tooThin": thin, "crossings": crossings, "repaired": repaired}
