import math


def migration_value(value, states, pd, lgd, rate, lgdSd=0, recoveryBase=None, horizon=1):
    alive = sum(s["probability"] for s in states)
    if abs(alive + pd - 1) > 1e-6:
        raise ValueError("the state probabilities and pd must add to 1")
    base = value if recoveryBase is None else recoveryBase
    good = sum(s["probability"] * s["value"] for s in states) / alive
    spreadOut = sum(s["probability"] * (s["value"] - good) ** 2 for s in states) / alive
    bad = base * (1 - lgd)
    mean = alive * good + pd * bad
    within = alive * spreadOut + pd * (base * lgdSd) ** 2
    between = alive * (good - mean) ** 2 + pd * (bad - mean) ** 2
    ts = math.log(good / value) / horizon - rate
    el = (good - mean) / value
    return {"expectedValue": mean, "totalSpread": ts, "expectedLoss": el, "expectedSpread": ts - el / horizon, "unexpectedLoss": math.sqrt(within + between) / value,
            "varianceFromMigration": alive * spreadOut / (within + between) if within + between else 0.0}
