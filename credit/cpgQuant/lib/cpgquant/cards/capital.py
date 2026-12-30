"""The cards of calcs/capital.py."""
from ..calcs.capital import EC_METHODS, RWA_METHODS
from .common import *


drawn("economicCapital",
      Figures(Col("capital", "EC", "money"), Col("var", "VaR", "money"), Col("es", "Expected shortfall", "money"), Col("expectedLoss", "EL", "money", 1), Col("ul", "UL", "money"),
              notes={"capital": lambda r: EC_METHODS[r["method"]], "var": lambda r: f"1 in {1 / (1 - r['confidence']):,.0f} years", "ul": "standard deviation of loss"}, title="Summary"),
      Bar("methods", "EC by method", lambda r: r["methods"], Col("label", "Method"), Col("capital", "EC", "money")),
      Bar("sensitivity", "Change in EC, one assumption at a time", lambda r: r["sensitivity"], Col("label", "Assumption"), Col("change", "Change in EC", "pct", 0, True), sort="down"),
      Line("curve", "Loss exceedance, one-factor", lambda r: r["curve"], Col("id", "Frequency"), Col("loss", "Loss", "money"), date=False, wide=True),
      Line("history", "EC over time, one-factor with CDS-implied PDs", lambda r: r["history"], Col("day", "Day", "date"), Col("capital", "EC", "money"), wide=True),
      Bar("sectors", "EC by sector", lambda r: r["sectors"], SECTOR, Col("capital", "EC", "money"), sort="down", wide=True),
      Grid("grid", "Obligors", lambda r: r["rows"], NAME, SECTOR, Col("pd", "One-year PD", "pct", 2), MONEY("loss", "Net LGD × EAD", 0), MONEY("expectedLoss", "EL", 2), MONEY("ulContribution", "Risk contribution to UL"), MONEY("capital", "EC"), Col("rate", "EC / net LGD × EAD", "pct", 0), sort="-capital", toolbar=True, firm="id"))


drawn("riskWeightedAssets",
      Figures(Col("rwa", "RWA", "money"), Col("weight", "Average risk weight", "pct", 0), Col("capital", "Regulatory capital", "money"), Col("floor", "Output floor", "money"), Col("ead", "EAD", "money"),
              notes={"rwa": lambda r: RWA_METHODS[r["method"]], "capital": lambda r: "8% of RWA", "floor": lambda r: "72.5% of standardised RWA" + ("" if r["method"] == "standardised" else ", binding" if r["floor"] > r["rwa"] else ", not binding")}, title="Summary"),
      Bar("methods", "RWA by approach", lambda r: r["methods"], Col("label", "Approach"), Col("rwa", "RWA", "money")),
      Bar("sectors", "RWA by sector", lambda r: r["sectors"], SECTOR, Col("rwa", "RWA", "money"), sort="down"),
      Dots("dots", "Regulatory against economic capital", lambda r: r["rows"], Col("economic", "EC at 99.9%", "money", 0), Col("capital", "Regulatory capital", "money", 0), names="name", wide=True, firm="id"),
      Grid("grid", "Obligors", lambda r: r["rows"], NAME, SECTOR, Col("rating", "Rating"), Col("pd", "One-year PD", "pct", 2), Col("maturity", "M", "num", 1, unit="years"), MONEY("ead", "EAD", 0), MONEY("covered", "Covered by CDS", 0), Col("riskWeight", "Risk weight", "pct", 0, help="Before CDS cover"), MONEY("rwa", "RWA", 0), MONEY("capital", "Regulatory capital"), MONEY("economic", "EC at 99.9%"), sort="-rwa", toolbar=True, firm="id"))
