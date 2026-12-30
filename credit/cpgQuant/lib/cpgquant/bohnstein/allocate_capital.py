def allocate(weights, contributions, total):
    if abs(sum(weights) - 1) > 1e-6:
        raise ValueError("weights must add to 1")
    raw = sum(w * c for w, c in zip(weights, contributions))
    return {"rawTotal": raw, "scale": total / raw, "capital": [c * total / raw for c in contributions]}
