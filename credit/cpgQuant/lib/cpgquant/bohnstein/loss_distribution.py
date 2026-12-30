import numpy as np
from scipy.special import ndtr, ndtri
from scipy.stats import binom

X, W = np.polynomial.hermite_e.hermegauss(160)
W = W / W.sum()


def loss_distribution(pd, correlation, lgd=1.0, confidence=0.9985, firms=None, atMost=None):
    a, b, c = np.sqrt(correlation), np.sqrt(1 - correlation), ndtri(pd)
    if firms is None:
        cdf = lambda x: float(ndtr((b * ndtri(min(max(x / lgd, 1e-300), 1 - 1e-16)) - c) / a))
        q = float(lgd * ndtr((a * ndtri(confidence) + c) / b))
        z = np.linspace(ndtri(confidence), 9, 4001)
        y = ndtr((a * z + c) / b) * np.exp(-z * z / 2) / np.sqrt(2 * np.pi)
        tail = float(lgd * ((y[1:] + y[:-1]) / 2 * np.diff(z)).sum() / (1 - confidence))
    else:
        cond = ndtr((c - a * X) / b)
        prob = (W[:, None] * binom.pmf(np.arange(firms + 1)[None, :], firms, cond[:, None])).sum(0)
        cum, loss = np.cumsum(prob), lgd * np.arange(firms + 1) / firms
        cdf = lambda x: float(cum[loss <= x + 1e-12][-1])
        k = int(np.searchsorted(cum, confidence))
        q = float(loss[k])
        tail = float(((prob[k + 1:] * loss[k + 1:]).sum() + (cum[k] - confidence) * q) / (1 - confidence))
    return {"expectedLoss": pd * lgd, "lossAtConfidence": q, "capital": q - pd * lgd, "averageLossBeyond": tail, "atMost": [cdf(x) for x in (atMost or [])]}
