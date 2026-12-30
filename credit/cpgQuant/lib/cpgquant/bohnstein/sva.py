def sva(netIncome, allocatedCapital, costOfCapital, expectedLoss=0):
    income = netIncome - expectedLoss
    charge = allocatedCapital * costOfCapital
    return {"sva": income - charge, "capitalCharge": charge, "returnOnCapital": income / allocatedCapital if allocatedCapital else None}
