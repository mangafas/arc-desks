import math


def pd_term_structure(t1, pd1, t2, pd2, at):
    if not (0 < pd1 < pd2 < 1 and 0 < t1 < t2):
        raise ValueError("cumulative PDs must rise with time and lie between 0 and 1")
    a, b = -math.log(1 - pd1), -math.log(1 - pd2)
    p = math.log(b / a) / math.log(t2 / t1)
    h = b ** (1 / p) / t2
    return {"shape": p, "rate": h, "cumulativePd": [1 - math.exp(-((h * t) ** p)) for t in at], "hazard": [h * p * (h * t) ** (p - 1) for t in at],
            "exponentialFromFirst": [1 - math.exp(-a / t1 * t) for t in at], "exponentialFromSecond": [1 - math.exp(-b / t2 * t) for t in at]}
