def lending_cutoff(defaultRate, costMissed, benefitGood, roc=None, costRefused=0, benefitCaught=0):
    d, g = defaultRate, 1 - defaultRate
    out = {"slope": g / d * (costRefused + benefitGood) / (costMissed + benefitCaught)}
    if roc:
        pts = sorted([list(p) for p in roc] + [[0, 0], [1, 1]])
        pts = [p for i, p in enumerate(pts) if i == 0 or p != pts[i - 1]]
        gain = lambda k, t: g * benefitGood * (1 - k) - g * costRefused * k + d * benefitCaught * t - d * costMissed * (1 - t)
        k, t = max(pts, key=lambda p: gain(*p))
        out["cutoff"] = {"goodRefused": k, "defaultsCaught": t, "allRefused": g * k + d * t, "profit": gain(k, t), "profitLendingToAll": gain(0, 0)}
        out["prices"] = []
        for (k0, t0), (k1, t1) in zip(pts, pts[1:]):
            share, bad = g * (k1 - k0) + d * (t1 - t0), d * (t1 - t0)
            out["prices"].append({"from": k0, "to": k1, "pd": bad / share if share else None, "breakEvenRevenue": costMissed * bad / (g * (k1 - k0)) if k1 > k0 else None})
    return out
