from scipy.stats import beta as law


def loan_loss(pd, alpha, beta, confidence=0.99, exposure=1):
    tail = 1 - confidence
    worst = 0.0 if pd <= tail else float(law.isf(tail / pd, alpha, beta))
    return {"meanLgd": alpha / (alpha + beta), "expectedLoss": exposure * pd * alpha / (alpha + beta), "extremeLoss": exposure * worst}
