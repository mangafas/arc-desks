import math


def missing_defaults(first, second, both, correlation=0, population=None):
    M1, M2, C, r = first, second, both, correlation
    if not 0 < C <= min(M1, M2):
        raise ValueError("both must be above zero and no larger than either total")
    if r == 0:
        N = M1 * M2 / C
    else:
        a = 1 - r * r * M1 * M2 / C**2
        b = -2 * M1 * M2 / C + r * r * M1 * M2 / C**2 * (M1 + M2)
        c = (M1 * M2 / C) ** 2 * (1 - r * r)
        if a <= 0 or b * b < 4 * a * c:
            raise ValueError("no answer for this correlation with this overlap")
        N = (-b + math.copysign(1, r) * math.sqrt(b * b - 4 * a * c)) / (2 * a)
    seen = M1 + M2 - C
    return {"estimated": N, "seen": seen, "missed": N - seen, "defaultRate": None if population is None else N / population}
