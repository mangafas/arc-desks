def cutoff_errors(refused, caught, defaultRate, firms=None):
    fp = (refused - caught * defaultRate) / (1 - defaultRate)
    if not 0 <= fp <= 1:
        raise ValueError("no portfolio has these three numbers together")
    out = {"defaultsCaught": caught, "defaultsMissed": 1 - caught, "goodRefused": fp, "goodAccepted": 1 - fp}
    if firms:
        D, N = firms * defaultRate, firms * (1 - defaultRate)
        out["counts"] = {"defaultsCaught": caught * D, "defaultsMissed": (1 - caught) * D, "goodRefused": fp * N, "goodAccepted": (1 - fp) * N}
    return out
