from scipy.stats import beta as law


def beta_shape(mean, sd, max=1, above=None, quantiles=None):
    if not 0 < mean < max or sd <= 0:
        raise ValueError("the mean must lie between 0 and max, and sd must be positive")
    m, v = mean / max, (sd / max) ** 2
    k = m * (1 - m) / v - 1
    if k <= 0:
        raise ValueError("this sd is too large for any beta distribution with this mean")
    a, b = m * k, (1 - m) * k
    out = {"alpha": a, "beta": b, "uShaped": a < 1 and b < 1}
    if above:
        out["above"] = [float(law.sf(x / max, a, b)) for x in above]
    if quantiles:
        out["quantiles"] = [float(max * law.ppf(q, a, b)) for q in quantiles]
    return out
