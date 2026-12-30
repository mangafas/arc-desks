import numpy as np


def robust(values, method, cohorts=None, lower=0.01, upper=0.99, weight=None, centre=None):
    x = np.asarray(values, float)
    label = np.asarray(cohorts if cohorts is not None else ["all"] * len(x))
    if len(label) != len(x):
        raise ValueError("give one cohort per value")
    if method == "winsorize":
        out = np.clip(x, np.quantile(x, lower), np.quantile(x, upper))
    elif method in ("median", "shrink"):
        mid = np.array([np.median(x[label == c]) for c in label]) if centre is None else np.full(len(x), float(centre))
        if method == "shrink" and (weight is None or not 0 <= weight <= 1):
            raise ValueError("shrink needs a weight from 0 to 1")
        out = mid if method == "median" else (1 - weight) * x + weight * mid
    else:
        raise ValueError("method is median, winsorize or shrink")
    return {"values": out.tolist(), "changed": int((out != x).sum())}
