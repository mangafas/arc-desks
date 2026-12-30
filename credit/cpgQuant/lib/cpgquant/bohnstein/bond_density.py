import math

import numpy as np


def bond_density(bonds, rate, recovery, claim="face"):
    bonds = sorted(bonds, key=lambda b: b["years"])
    ends = [b["years"] for b in bonds]
    if len(set(ends)) != len(ends):
        raise ValueError("use one bond per maturity")

    def flows(b):
        n = round(b["years"] * 2)
        return [(b["years"] - k / 2, b["coupon"] / 2) for k in range(n - 1, -1, -1) if b["years"] - k / 2 > 1e-9] + [(b["years"], 1.0)]

    safe = lambda b, t=0.0: sum(c * math.exp(-rate * s) for s, c in flows(b) if s > t)

    def beta(lo, hi, b):
        n = 200
        mids = lo + (np.arange(n) + 0.5) * (hi - lo) / n
        lost = [safe(b, t) - recovery * (safe(b, t) if claim == "treasury" else math.exp(-rate * t)) for t in mids]
        return float(np.mean(lost) * (hi - lo))

    q, out, starts = [], [], [0.0] + ends[:-1]
    for j, b in enumerate(bonds):
        base = safe(b) - sum(q[i] * beta(starts[i], ends[i], b) for i in range(j))
        left = 1 - sum(q[i] * (ends[i] - starts[i]) for i in range(j))
        width, own = ends[j] - starts[j], beta(starts[j], ends[j], b)
        low, high = sorted((base - own / width * left, base))
        q.append((base - b["price"]) / own)
        out.append({"years": ends[j], "density": q[j], "cumulativePd": 1 - left + q[j] * width, "lowestPrice": low, "highestPrice": high, "explained": low <= b["price"] <= high})
    return {"bonds": out}
