def base_rate(pds, sampleRate, trueRate):
    s, t = sampleRate, trueRate
    if not (0 < s < 1 and 0 < t < 1):
        raise ValueError("rates must lie between 0 and 1")
    return {"bayes": [t * (p - p * s) / (s - p * s + p * t - s * t) for p in pds], "simple": [p * t / s for p in pds]}
