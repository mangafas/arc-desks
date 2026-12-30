import numpy as np


def factor_curve(at, values=None, defaulted=None, buckets=10, edges=None):
    if edges is not None:
        q = np.interp(at, edges, np.arange(len(edges)) / buckets)
        return {"quantiles": q.tolist()}
    x, d = np.asarray(values, float), np.asarray(defaulted, float)
    if len(x) < 5 * buckets:
        raise ValueError("use fewer buckets: each needs at least 5 firms")
    order = np.argsort(x, kind="stable")
    groups = np.array_split(order, buckets)
    rate = np.array([d[g].mean() for g in groups])
    pad = np.r_[rate[0], rate, rate[-1]]
    smooth = (pad[:-2] + pad[1:-1] + pad[2:]) / 3
    centre = (np.arange(buckets) + 0.5) / buckets
    bounds = np.quantile(x, np.arange(buckets + 1) / buckets)
    q = np.interp(at, bounds, np.arange(buckets + 1) / buckets)
    step = np.diff(smooth)
    return {"bucketRates": rate.tolist(), "smoothed": smooth.tolist(), "bounds": bounds.tolist(), "quantiles": q.tolist(), "transformed": np.interp(q, centre, smooth).tolist(),
            "oneDirection": bool((step >= 0).all() or (step <= 0).all())}
