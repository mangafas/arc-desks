import math

MODELS = {
    "z1968": (0, {"WC_TA": 1.2, "RE_TA": 1.4, "EBIT_TA": 3.3, "MVE_TD": 0.6, "Sales_TA": 0.999}),
    "z1993": (0, {"WC_TA": 0.717, "RE_TA": 0.847, "EBIT_TA": 3.107, "BVE_TD": 0.420, "Sales_TA": 0.998}),
    "z1995": (3.25, {"WC_TA": 6.56, "RE_TA": 3.26, "EBIT_TA": 6.72, "BVE_TD": 1.05}),
    "shumway2001": (-13.303, {"TL_TA": 3.593, "NI_TA": -1.982, "alpha": -1.809, "volatility": 5.791, "relativeSize": -0.467}),
}
RATINGS = {"AAA": 5.31, "AA": 4.99, "A": 4.22, "BBB": 3.37, "BB": 2.27, "B": 1.79, "CCC": 0.45}


def z_score(model, ratios):
    constant, weights = MODELS[model]
    if set(ratios) != set(weights):
        raise ValueError(f"{model} needs exactly {sorted(weights)}")
    parts = {k: w * ratios[k] for k, w in weights.items()}
    score = constant + sum(parts.values())
    out = {"score": score, "parts": parts}
    if model == "z1968":
        out["zone"] = "distress" if score < 1.81 else "safe" if score > 2.99 else "grey"
        out["nearestRating2004"] = min(RATINGS, key=lambda r: abs(RATINGS[r] - score))
    if model == "shumway2001":
        out["pd"] = 1 / (1 + math.exp(-score))
    return out
