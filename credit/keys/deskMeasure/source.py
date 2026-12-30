import sys

sys.path.insert(0, "../desk/lib")
from bank import *

import math
import os
from statistics import NormalDist

GROUPS = {"company": "Borrower", "other": "Hedge", "day": "Dates", "days": "Fit", "penalty": "Fit", "method": "Method", "measure": "Method", "pdMethod": "Method", "confidence": "Method",
          "correlation": "Method", "sectorShare": "Method", "horizon": "Method", "priceOfRisk": "Method", "lgd": "Loss", "lgdSd": "Loss", "ccf": "Loss", "recovery": "Loss", "seller": "Loss",
          "hurdle": "Return", "maxWeight": "Return", "index": "Hedge", "amount": "Loan", "drawnShare": "Loan", "years": "Loan", "margin": "Loan", "fee": "Loan", "stage2": "Accounts", "move": "Accounts", "sicr": "Method"}
COMMON = {"lgd": [0.4, 0.6, 0.75], "ccf": [0.2, 0.4, 0.75], "recovery": [0.25, 0.4, 0.6], "confidence": [0.99, 0.995, 0.999], "horizon": [1, 3, 5], "years": [1, 3, 5, 7], "drawnShare": [0, 0.3, 1],
          "hurdle": [0.08, 0.1, 0.12], "amount": [50, 100, 200], "correlation": [0.1, 0.2, 0.3], "priceOfRisk": [0.3, 0.4, 0.5], "margin": [75, 125, 250], "fee": [10, 25, 40], "days": [60, 126, 252]}
EFFECT = {"expectedLoss": ("expectedLoss", 1), "economicCapital": ("capital", 1), "riskWeightedAssets": ("rwa", 1), "riskAdjustedReturn": ("raroc", 100), "cs01": ("net", 1),
          "hedgeRatio": ("notional", 1), "probabilityOfDefault": ("pd", 100), "evaluatedSpread": ("spread", 1)}


# The settings whose effect is worked out while a reader looks. The other choices have charts of their own, and take longer than a reader waits.
QUICK = {"lgd", "ccf", "recovery"}


def run(measure, args):
    """In this process, so that a line of tries starts Python once."""
    sys.path.insert(0, os.path.abspath("../cpgQuant/lib"))
    from cpgquant import run as calculate
    return calculate(measure, **{key: value for key, value in args.items() if value is not None})["result"]


def term(id, symbol, value, op="", unit="", digits=1, means=None):
    return {"id": id, "symbol": symbol, "op": op, "value": r(value, 6), "unit": unit, "digits": digits, **({"means": means} if means else {})}


def told(measure, x, args):
    add = lambda key: sum(row.get(key) or 0 for row in x["rows"])
    if measure == "expectedLoss":
        gross = add("grossLoss")
        net = add("loss") if x["method"] == "net" else gross
        return ("EL", x["expectedLoss"], "$m", 1), [
            term("pd", "PD", 100 * add("expectedLoss") / net, "=", "%", 2, "Chance of default within a year, averaged over borrowers by what each would lose." if x["method"] in ("net", "gross") else
                 "Loss as a share of LGD × EAD: the chance of default over each loan's horizon under the method, discounted."),
            term("loss", "LGD × EAD", gross, "× (", "$m", 0, "Lost if every borrower failed. EAD is drawn plus CCF × undrawn, less the share sold."),
            term("cds", "CDS cover", gross - net, "−", "$m", 0, "What protection would pay back of that."), {"id": "end", "symbol": "", "op": ")"}], "Not yet: free data has no defaults of these companies." , [
            "Adds up over borrowers: correlation does not change it.", "LGD and CCF are one assumption for every loan."]
    if measure == "economicCapital":
        return ("EC", x["capital"], "$m", 0), [term("var", "VaR", x["var"], "=", "$m", 0, f"Loss in a year that is passed once in {round(1 / (1 - x['confidence'])):,} years."),
            term("el", "EL", x["expectedLoss"], "−", "$m", 1, "Loss expected on average, net of protection.")], "Not possible: a tail this far out has no observations.", [
            "Default only: no loss from a downgrade or a wider spread.", "PD and LGD are independent. In a downturn they rise together."]
    if measure == "riskWeightedAssets":
        return ("RWA", x["rwa"], "$m", 0), [term("weight", "risk weight", 100 * x["weight"], "=", "%", 1, "Average over borrowers, by EAD, under the approach chosen."),
            term("ead", "EAD", x["ead"], "×", "$m", 0, "Drawn plus CCF × undrawn, less the share sold.")], "Checked against the regulator's own table.", [
            f"Regulatory capital is 8% of it, before buffers: {x['capital']:,.0f} million.", "Protection counts in full, by the seller's risk weight. Basel recognises less where it ends before the loan."]
    if measure == "riskAdjustedReturn":
        income, cost, loss, capital = add("income"), add("cdsCost"), add("expectedLoss"), sum(row["capital"] or 0 for row in x["rows"])
        return ("RAROC", 100 * x["raroc"], "%", 1), [term("income", "income", income, "= (", "$m", 1, "Loan margin and commitment fee in a year."), term("cost", "CDS cost", cost, "−", "$m", 1, "Premium paid for protection."),
            term("el", "EL", loss, "−", "$m", 1, "Loss expected on average."), term("ec", "EC", (income - cost - loss) / (x["raroc"] - x["riskFree"]), ") ÷", "$m", 0, "Economic capital in use."),
            term("rf", "risk-free", 100 * x["riskFree"], "+", "%", 1, "Earned on that capital.")], "Not yet: no realised returns to set it against.", [
            "Operating costs, tax and other business with the borrower are not in the data. Other business is often why a bank lends."]
    if measure == "cs01":
        return ("Net CS01", x["net"], "$k", 0), [term("loans", "loans", x["loans"], "=", "$k", 0, "Change in the loans' value when every spread widens by 1 bp."),
            term("cds", "CDS", x["cds"], "+", "$k", 0, "The same for the protection.")], "Priced as the contracts that trade: checked against QuantLib.", [
            "For a large move it is not a multiple: value is convex in the spread."]
    if measure == "hedgeRatio":
        jump = x["method"] == "jtd"
        loan = 1000 * x["loanJtd"] if jump else x["loanCs01"]
        return ("Hedge", x["notional"], "$m", 1), [term("loan", "loan JTD" if jump else "loan CS01", abs(loan), "=", "$k", 1, "What the loan loses if the borrower fails now." if jump else "What the loan loses when the spread widens by 1 bp."),
            term("unit", "hedge JTD per $m" if jump else "hedge CS01 per $m", -loan / x["notional"] if x["notional"] else None, "÷", "$k", 2, "What each million of the hedge gains in the same case, times its beta where the hedge is another name.")], (
            f"Removed {100 * x['effectiveness']:.0f}% of the variance of weekly P&L over the window it was fitted on." if x.get("effectiveness") is not None else "Not yet: too few weeks with prices."), [
            "An index or another name pays almost nothing if this borrower alone fails.", "The loan and the hedge move by the same number of bp, whatever their maturities."]
    if measure == "probabilityOfDefault":
        if x.get("physical") is None or x.get("riskNeutral") is None:
            return None
        n = NormalDist()
        premium = n.inv_cdf(x["riskNeutral"]) - n.inv_cdf(x["physical"])
        return ("PD, risk-neutral", 100 * x["riskNeutral"], "%", 2), [term("physical", "PD, physical", 100 * x["physical"], "= Φ( Φ⁻¹(", "%", 2, f"Chance that the borrower defaults within {x['horizon']} years, without a premium for risk."),
            term("premium", "R λ √T", premium, ") +", "", 3, "Correlation with the market, times the market price of risk, times the root of the horizon."), {"id": "end", "symbol": "", "op": ")"}], (
            "Not on defaults: free data has none of these companies."), ["Risk-neutral is for pricing and hedging, physical for loss and capital.", "λ and R are one assumption for every borrower."]
    if measure == "evaluatedSpread":
        first, *middle, _ = x["steps"]
        beta = {row["input"]: row["coefficient"] for row in x["coefficients"]}
        return ("Evaluated spread", x["spread"], "bp", 1), [term("last", "last trade", first["value"], "=", "bp", 1, f"Traded on {long_day(x['lastTraded'])}, {x['age']} trading days earlier.")] + [
            term(f"b{i}", step["label"], abs(step["value"]), "−" if step["value"] < 0 else "+", "bp", 1, f"Its log change since that trade, times {beta.get(step['label'], 0):.2f}." if step["label"] in beta else None) for i, step in enumerate(middle)], (
            f"Off by {100 * x['errors']['model']:.1f}% on average on {x['tested']:,} later trades it had not seen. The last trade is off by {100 * x['errors']['last']:.1f}%."), [
            "Tested only on days when a trade came. Names that stay silent may behave differently.", "Without a trade it sees news about one company only through its share price."]


def deskMeasure(calculation="expectedLoss", view="formula", **more):
    more.pop("arc", None)
    tries = more.pop("try", None)
    args = {key: value for key, value in more.items() if value is not None}
    if calculation not in EFFECT:
        raise ValueError(f"no calculation {calculation}")
    if view == "settings":
        rows = ask("cpgQuant." + calculation, "cpgQuantSettings", {})
        return [{**row, "category": GROUPS.get(row["id"], "Method"),
                 **({"common": [v for v in COMMON[row["id"]] if row["min"] <= v <= row["max"]]} if row["kind"] == "number" and row["id"] in COMMON else {})} for row in rows]
    if tries is not None:
        key, scale = EFFECT[calculation]
        found = {}
        for name, values in tries.items():
            if calculation == "expectedLoss" and name not in QUICK:
                continue
            found[name] = []
            for value in values:
                try:
                    found[name].append(r(scale * run(calculation, {**args, name: value})[key], 4))
                except (ValueError, KeyError, TypeError):
                    found[name].append(None)
        return found
    x = run(calculation, args)
    parts = told(calculation, x, args)
    if parts is None:
        return None
    (label, value, unit, digits), terms, test, assumes = parts
    return {"result": {"label": label, "value": r(value, 6), "unit": unit, "digits": digits}, "terms": terms, "test": test, "assumes": assumes or [],
            **({"of": names().get(x["company"], {}).get("name")} if x.get("company") else {})}
