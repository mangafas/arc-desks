import numpy as np
from scipy.linalg import expm

TABLES = {
    "us": [[93.4, 6.3, .4, 0, 0, 0, 0, 0], [.7, 91.1, 7.8, .3, .1, 0, 0, 0], [.1, 2.2, 91.4, 5.6, .5, .2, 0, 0], [.1, .2, 4.7, 88.8, 4.8, 1.0, .2, .2],
           [0, 0, .7, 6.5, 81.7, 9.5, .7, .9], [0, 0, .2, .8, 7.4, 81.7, 5.1, 4.9], [0, 0, 0, .1, 3.8, 7.8, 66.9, 21.5]],
    "europe": [[92.6, 7.2, .2, 0, .1, 0, 0, 0], [1.4, 91.2, 7.3, .1, 0, 0, 0, 0], [0, 4.1, 91.1, 4.5, .2, .1, 0, 0], [0, .3, 6.8, 84.6, 6.5, 1.6, .1, .1],
               [0, 0, 1.1, 6.3, 80.4, 11.4, .2, .6], [0, 0, .3, 1.1, 9.2, 72.6, 12.0, 4.8], [0, 0, 0, 0, .6, 21.0, 54.8, 23.7]],
    "japan": [[90.1, 9.2, .7, 0, 0, 0, 0, 0], [.7, 90.6, 8.7, 0, 0, 0, 0, 0], [0, 1.3, 94.0, 4.7, .1, 0, 0, 0], [0, 0, 4.8, 90.2, 4.7, .2, .1, 0],
              [0, 0, 0, 7.9, 86.4, 5.4, .2, .2], [0, 0, 0, 0, 16.6, 82.9, .5, 0], [0, 0, 0, 0, 0, 16.7, 83.3, 0]],
}


def transitions(years, generator=None, matrix=None, table=None, histories=None, size=None, premia=None, recovery=None, rate=None):
    labels = None
    if histories:
        moves, time = np.zeros((size, size)), np.zeros(size)
        for h in histories:
            path = h["states"]
            for (t0, a), nxt in zip(path, path[1:] + [[h["end"], None]]):
                time[a] += nxt[0] - t0
                if nxt[1] is not None:
                    moves[a, nxt[1]] += 1
        generator = np.divide(moves, time[:, None], out=np.zeros_like(moves), where=time[:, None] > 0)
        generator[-1] = 0
        np.fill_diagonal(generator, 0)
        np.fill_diagonal(generator, -generator.sum(1))
    if table:
        M = np.array(TABLES[table] + [[0] * 7 + [100]]) / 100
        matrix, labels = M / M.sum(1, keepdims=True), ["Aaa", "Aa", "A", "Baa", "Ba", "B", "Caa-C", "Default"]
    if generator is not None:
        G = np.asarray(generator, float)
        if abs(G.sum(1)).max() > 1e-9:
            raise ValueError("each generator row must add to 0")
        at = lambda t, U=1: expm(np.asarray(U) * G * t)
    else:
        P = np.asarray(matrix, float)
        if abs(P.sum(1) - 1).max() > 0.005 or any(t != int(t) for t in years):
            raise ValueError("rows must add to 1, and horizons must be whole years")

        def at(t, U=1):
            Q = P.copy()
            if np.ndim(U):
                off = P * np.asarray(U)
                np.fill_diagonal(off, 0)
                if (off.sum(1) > 1).any():
                    raise ValueError("these premia push probabilities above 1")
                Q = off + np.diag(1 - off.sum(1))
            return np.linalg.matrix_power(Q, int(t))
    out = {"labels": labels, "matrix": at(years[0]).tolist(), "defaultBy": {str(t): at(t)[:-1, -1].tolist() for t in years}}
    if histories:
        out["generator"] = generator.tolist()
    if premia is not None:
        U = np.r_[premia, 1.0][:, None]
        out["spreads"] = {str(t): (-np.log(recovery + (1 - recovery) * (1 - at(t, U)[:-1, -1])) / t).tolist() for t in years}
    return out
