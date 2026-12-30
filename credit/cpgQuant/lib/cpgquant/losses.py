"""How much the whole book could lose in a year, worked out exactly rather than simulated.

One common factor moves every borrower. Once it is fixed, borrowers default independently, so the distribution of the sum
follows from multiplying the borrowers' transforms. Averaging over the factor gives the answer, with no random numbers.
"""
import numpy as np
from scipy.special import ndtr, ndtri


def basel_correlation(pd):
    """The regulator's asset correlation for companies, 12% to 24%, lower for weaker names (CRE31.5)."""
    w = (1 - np.exp(-50 * np.asarray(pd, float))) / (1 - np.exp(-50))
    return 0.12 * w + 0.24 * (1 - w)


def distribution(loss, pd, correlation, unit=1.0, contributions=True, points=161):
    """Chance of each total loss on a grid of `unit`, and per borrower E[its loss; total = x] on the same grid.

    A loss between two grid points is split between them so that its mean is exact.
    """
    loss, pd, rho = (np.broadcast_to(np.asarray(x, float), np.shape(loss)).copy() for x in (loss, pd, correlation))
    if (loss < 0).any() or ((pd < 0) | (pd >= 1)).any() or ((rho < 0) | (rho >= 1)).any():
        raise ValueError("need losses of at least 0, and chances and correlations from 0 to below 1")
    k = np.floor(loss / unit).astype(int)
    f = loss / unit - k
    size = 1 << int(np.ceil(np.log2(k.sum() + len(k) + 2)))
    freq = np.arange(size // 2 + 1)
    low = np.exp(-2j * np.pi * ((freq[None, :] * k[:, None]) % size) / size)
    high = low * np.exp(-2j * np.pi * freq / size)
    one = (1 - f)[:, None] * low + f[:, None] * high
    own = unit * (((1 - f) * k)[:, None] * low + (f * (k + 1))[:, None] * high)
    z = np.linspace(-9, 9, points)
    weight = np.exp(-z * z / 2)
    weight /= weight.sum()
    total, parts = np.zeros(len(freq), complex), np.zeros(low.shape if contributions else (0, 0), complex)
    barrier = ndtri(pd)
    for zi, wi in zip(z, weight):
        p = ndtr((barrier - np.sqrt(rho) * zi) / np.sqrt(1 - rho))[:, None]
        phi = 1 - p + p * one
        if not contributions:
            total += wi * phi.prod(0)
            continue
        before = np.ones_like(phi)
        np.cumprod(phi[:-1], axis=0, out=before[1:])
        after = np.ones_like(phi)
        after[:-1] = np.cumprod(phi[:0:-1], axis=0)[::-1]
        total += wi * before[-1] * phi[-1]
        parts += wi * p * own * before * after
    chance = np.fft.irfft(total, size)
    return unit * np.arange(size), chance, np.fft.irfft(parts, size, axis=1) if contributions else None


def tail(x, chance, confidence, parts=None):
    """Loss at a confidence level, the average loss beyond it, and each borrower's part of that average. The parts add up to it."""
    cum = np.cumsum(chance)
    q = int(np.searchsorted(cum, confidence - 1e-13))
    w = np.where(np.arange(len(x)) > q, 1.0, 0.0)
    w[q] = (cum[q] - confidence) / chance[q] if chance[q] > 0 else 0.0
    beyond = float((w * chance * x).sum() / (1 - confidence))
    return float(x[q]), beyond, None if parts is None else (parts @ w) / (1 - confidence)
