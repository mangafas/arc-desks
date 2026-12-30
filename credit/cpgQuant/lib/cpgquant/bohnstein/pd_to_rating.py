import math


def pd_to_rating(pds, classes=None, cutoff="geometric", shares=None):
    if shares:
        order = sorted(range(len(pds)), key=lambda i: pds[i])
        total, ends, run = sum(s for _, s in shares), [], 0.0
        for name, s in shares:
            run += s / total
            ends.append((name, run * len(pds)))
        out = [None] * len(pds)
        for rank, i in enumerate(order):
            out[i] = next((n for n, e in ends if rank + 0.5 <= e + 1e-9), ends[-1][0])
        return {"ratings": out}
    rule = {"actual": lambda a, b: a, "midpoint": lambda a, b: (a + b) / 2, "geometric": lambda a, b: math.sqrt(a * b)}[cutoff]
    rates = [r for _, r in classes]
    if rates != sorted(rates):
        raise ValueError("list the classes from best to worst")
    cuts = [rule(a, b) for a, b in zip(rates, rates[1:])]
    return {"cutoffs": cuts, "ratings": [classes[sum(p > c for c in cuts)][0] for p in pds]}
