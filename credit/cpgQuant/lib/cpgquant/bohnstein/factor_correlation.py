import math


def factor_correlation(a, b, factorSds, sdA=None, sdB=None, r2A=None, r2B=None):
    size = lambda x: math.sqrt(sum((v * factorSds[f]) ** 2 for f, v in x.items()))
    sdA = size(a) / math.sqrt(r2A) if sdA is None else sdA
    sdB = size(b) / math.sqrt(r2B) if sdB is None else sdB
    if size(a) > sdA * (1 + 1e-9) or size(b) > sdB * (1 + 1e-9):
        raise ValueError("the factors explain more than the whole of a firm's variance")
    parts = {f: a[f] * b[f] * factorSds[f] ** 2 / (sdA * sdB) for f in a if f in b}
    return {"correlation": sum(parts.values()), "parts": parts, "r2A": (size(a) / sdA) ** 2, "r2B": (size(b) / sdB) ** 2}
