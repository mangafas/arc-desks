import math

import numpy as np


def kalman(observations, A, B, C, D, noiseY, noiseX, start, startCovariance):
    A, C, x = (np.atleast_1d(np.asarray(v, float)) for v in (A, C, start))
    B, D, R, Q, S = (np.atleast_2d(np.asarray(v, float)) for v in (B, D, noiseY, noiseX, startCovariance))
    total, states, variances = 0.0, [], []
    for y in observations:
        x, S = C + D @ x, D @ S @ D.T + Q
        miss = np.atleast_1d(np.asarray(y, float)) - (A + B @ x)
        V = B @ S @ B.T + R
        gain = S @ B.T @ np.linalg.inv(V)
        total -= 0.5 * (len(miss) * math.log(2 * math.pi) + math.log(np.linalg.det(V)) + float(miss @ np.linalg.solve(V, miss)))
        x, S = x + gain @ miss, S - gain @ B @ S
        states.append(x.tolist())
        variances.append(np.diag(S).tolist())
    return {"states": states, "variances": variances, "logLikelihood": total}
