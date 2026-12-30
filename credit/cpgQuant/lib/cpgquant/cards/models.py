"""The cards of calcs/models.py."""
from ..calcs.models import CALIBRATION, FACTORS, SHOWS
from .common import *

METHOD_NAMES = {x["id"]: x["name"] for x in CALIBRATION["methods"]}


drawn("downgradeProbability",
      Figures(Col("probability", "Downgrade probability", "pct", 0), Col("average", "Average issuer", "pct", 0), Col("rank", "Rank, riskiest first", "num", 0), Col("events", "Downgrades in sample", "num", 0), Col("sampleRate", "Sample downgrade rate", "pct", 0),
              notes={"probability": lambda r: "within one year", "average": lambda r: "at the mean of each factor", "rank": lambda r: f"of {len(r['rows'])}", "events": lambda r: f"{r['issuerYears']} issuer-years, {r['from']}-{r['to']}", "sampleRate": lambda r: f"{r['worstShare']:.0%} of them in {r['worstYear']}"}, title="Summary"),
      Bar("drivers", "Contribution of each factor", lambda r: r["drivers"], Col("factor", "Factor"), Col("push", "Change in probability", "pct", 1, True)),
      Ranges("ranges", "Coefficients, 95% interval", lambda r: [{"label": f["factor"], "low": f["coefficient"] - 1.96 * f["error"], "high": f["coefficient"] + 1.96 * f["error"], "value": f["coefficient"]} for f in r["coefficients"]], Col("coefficient", "Coefficient", "num", signed=True)),
      Grid("factors", "Factors", lambda r: r["coefficients"], Col("factor", "Factor"), Col("own", "This company", "num"), Col("mean", "Sample mean", "num"), Col("t", "t-statistic", "num", 1, signed=True, red=False), Col("vif", "VIF", "num", 1)),
      Line("univariate", "Downgrade rate by factor quintile", lambda r: r["univariate"], Col("quintile", "Quintile, lowest to highest", "num", 0), Col("rate", "Downgrade rate", "pct", 0), "factor", date=False),
      Line("survival", "Issuers not yet downgraded", lambda r: r["survival"], Col("years", "Years since first rating", "num", 0), Col("left", "Not downgraded", "pct", 0), "group", date=False),
      Grid("selection", "Model selection", lambda r: r["selection"], Col("model", "Factors"), Col("logLikelihood", "Log-likelihood", "num", 1, red=False), Col("aic", "AIC", "num", 1), Col("behind", "AIC above best", "num", 1), sort="aic"),
      Grid("grid", "All companies", lambda r: r["rows"], NAME, SECTOR, Col("probability", "Downgrade probability", "pct", 0), Col("agency", "Egan-Jones rating"), *(Col(k, n, *SHOWS.get(k, ("pct", 0))) for k, n in FACTORS.items() if k != "rating"), BP, sort="-probability", toolbar=True, firm="id"))


drawn("accuracyRatio",
      Figures(Col("ar", "AR", "pct", 0, red=False), Col("auc", "AUC", "num"), Col("benchmarkAr", "Benchmark AR", "pct", 0, red=False), Col("verdict", "Difference"), Col("tested", "Downgrades tested", "num", 0), Col("needed", "Events needed", "num", 0),
              notes={"ar": lambda r: f"95% interval {100 * r['interval'][0]:.0f} to {100 * r['interval'][1]:.0f}", "benchmarkAr": lambda r: FACTORS[r["benchmark"]], "tested": lambda r: f"of {r['issuerYears']} issuer-years", "needed": lambda r: "to call this difference"}, title="Summary"),
      Line("roc", "ROC curve", lambda r: r["curve"], Col("false", "False positive rate", "pct", 0), Col("true", "True positive rate", "pct", 0), "series", highlight=["Model"], date=False),
      Grid("scores", "AR of each score", lambda r: r["scores"], Col("score", "Score"), Col("ar", "AR", "pct", 0, red=False), Col("low", "95% low", "pct", 0, red=False), Col("high", "95% high", "pct", 0, red=False), sort="-ar", wide=False),
      Figures(Col("refused", "Refused at the optimal cutoff", "pct", 0), Col("typeI", "Type I error", "pct", 0), Col("typeII", "Type II error", "pct", 0), Col("precision", "Refused and downgraded", "pct", 0),
              notes={"typeI": lambda r: "downgrades missed", "typeII": lambda r: "good names refused", "precision": lambda r: "of all refused"}, id="cutoff", title="Optimal cutoff"),
      Line("cost", "Cost by share refused", lambda r: r["cost"], Col("refused", "Refused", "pct", 0), Col("cost", "Cost per name, in wrong refusals", "num"), date=False),
      Bar("years", "Downgrades by year, expected and actual", lambda r: long(r["years"], "year", {"expected": "Expected", "actual": "Actual"}), Col("year", "Year"), Col("value", "Downgrades", "num", 0), across=False, series="series"))


drawn("pdCalibration",
      Figures(Col("expected", "Expected defaults", "num", 1), Col("observed", "Observed defaults", "num", 0), Col("typical", "Median year", "num", 0), Col("tail", "Probability of this many or fewer", "pct", 0), Col("bound", "Upper bound on average PD", "pct", 2), Col("verdict", "PD level"), Col("shock", "Implied systematic shock", "num", 1, signed=True, red=False),
              notes={"expected": lambda r: f"average PD {100 * r['averagePd']:.2f}%, {r['obligors']} obligors", "typical": lambda r: METHOD_NAMES[r["method"]], "bound": lambda r: f"at {100 * r['confidence']:g}% confidence", "shock": lambda r: "standard deviations, + is a good year"}, title="Summary"),
      Bar("counts", "Number of defaults in a year", lambda r: r["counts"], Col("defaults", "Defaults"), Col("probability", "Probability", "pct", 1), across=False, series="series", wide=True),
      Bar("grades", "PD by internal grade", lambda r: long(r["grades"], "grade", {"pd": "Average PD", "bound": "Upper bound"}), Col("grade", "Grade"), Col("value", "PD", "pct", 1), across=False, series="series"),
      Line("obligors", "Upper bound with no defaults, by number of obligors", lambda r: r["curve"], Col("obligors", "Obligors", "num", 0), Col("bound", "Upper bound on PD", "pct", 1), "correlation", date=False),
      Grid("table", "Internal grades", lambda r: r["grades"], Col("grade", "Grade"), Col("obligors", "Obligors", "num", 0, total=True), Col("expected", "Expected defaults", "num", 2, total=True), Col("observed", "Observed defaults", "num", 0, total=True), Col("pooled", "Obligors in this grade and weaker", "num", 0), Col("verdict", "PD against the bound")))
