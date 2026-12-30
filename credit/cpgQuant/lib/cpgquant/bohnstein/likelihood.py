import math


def likelihood(models):
    out = {}
    for name, rows in models.items():
        if any(not 0 < p < 1 for p, _, _ in rows):
            raise ValueError("PDs must lie strictly between 0 and 1")
        out[name] = {"logLikelihood": sum(k * math.log(p) + (n - k) * math.log(1 - p) for p, n, k in rows),
                     "expectedDefaults": sum(p * n for p, n, _ in rows), "actualDefaults": sum(k for _, _, k in rows),
                     "withCount": sum(k * math.log(p) + (n - k) * math.log(1 - p) + math.lgamma(n + 1) - math.lgamma(k + 1) - math.lgamma(n - k + 1) for p, n, k in rows)}
    best = max(v["logLikelihood"] for v in out.values())
    for v in out.values():
        v["behindBest"] = best - v["logLikelihood"]
    return out
