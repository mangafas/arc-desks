import numpy as np


def systematic_share(returns, indexes, order):
    y = np.asarray(returns, float)
    y = y - y.mean()
    left, basis, parts = y.copy(), [], {}
    for name in order:
        x = np.asarray(indexes[name], float)
        x = x - x.mean()
        start = x @ x
        for b in basis:
            x = x - (x @ b) * b
        size = np.sqrt(x @ x)
        if size < 1e-9 * np.sqrt(start):
            parts[name] = 0.0
            continue
        b = x / size
        basis.append(b)
        parts[name] = float((y @ b) ** 2 / (y @ y))
    r2 = sum(parts.values())
    n, k = len(y), len(basis)
    return {"r2": r2, "adjustedR2": 1 - (1 - r2) * (n - 1) / (n - k - 1), "parts": parts}
