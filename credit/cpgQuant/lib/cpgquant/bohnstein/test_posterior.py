def posterior(prevalence, hitRate, correctNegativeRate):
    true, false = prevalence * hitRate, (1 - prevalence) * (1 - correctNegativeRate)
    return {"trueGivenPositive": true / (true + false), "flagged": true + false}
