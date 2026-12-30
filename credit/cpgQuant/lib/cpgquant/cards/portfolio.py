"""The cards of calcs/portfolio.py."""
from .common import *


drawn("concentration",
      Figures(Col("hhi", "HHI", "num", 4), Col("effective", "Effective number", "num", 0), Col("top10", "Top 10", "pct", 0), Col("half", "Names with half", "num", 0), Col("granularity", "Name concentration", "money", 0), Col("close", "Limits over 90% used", "num", 0),
              notes={"hhi": lambda r: f"{r['baseName']} by {r['by']}", "effective": lambda r: f"of {r['count']}", "granularity": lambda r: f"of ${r['capital']:,.0f}m EC", "close": lambda r: f"of {len(r['limits'])}, {r['over']} breached"}, title="Summary"),
      Bar("shares", "Largest shares", lambda r: r["shares"][:15], Col("name", "Name"), Col("share", "Share", "pct", 1), sort="down"),
      Line("cumulative", "Cumulative share, largest first", lambda r: r["cumulative"], Col("rank", "Names", "num", 0), Col("share", "Share", "pct", 0), date=False),
      Bar("limits", "Limit utilisation, fullest first", lambda r: [x for x in r["limits"] if x["scope"].lower() == r["by"]][:15], Col("name", "Limit"), Col("used", "Used", "pct", 0), sort="down", wide=True, references=[{"axis": "y", "at": 100, "label": "Limit"}]),
      Grid("grid", "Obligors", lambda r: r["rows"], NAME, SECTOR, MONEY("ead", "EAD", 0), Col("eadShare", "Share of EAD", "pct", 1), MONEY("loss", "Net LGD × EAD", 0), MONEY("capital", "EC"), Col("capitalShare", "Share of EC", "pct", 1), Col("ratio", "EC share / EAD share", "num", 1), sort="-capital", toolbar=True, firm="id"),
      Grid("limitGrid", "Limits", lambda r: r["limits"], Col("name", "Limit"), Col("scope", "Scope"), Col("measure", "Measure"), Col("value", "Exposure", "money", 2), Col("limit", "Limit", "money", 2), Col("used", "Used", "pct", 0), Col("daysOver", "Days in breach", "num", 0), sort="-used", toolbar=True))


drawn("riskAdjustedReturn",
      Figures(Col("raroc", "RAROC", "pct", 1), Col("sva", "SVA", "money", 1, True), Col("vasicek", "Vasicek ratio", "pct", 1, True), Col("sharpe", "Sharpe ratio", "num", 2, True), Col("above", "Obligors above the hurdle", "num", 0), Col("saved", "UL saved by optimised weights", "pct", 0),
              notes={"raroc": lambda r: f"hurdle {r['hurdle']:.1%}", "above": lambda r: f"of {r['count']} using EC", "saved": lambda r: "net spread no lower, before CDS"}, title="Summary"),
      Bridge("steps", "Break-even and loan income", lambda r: r["steps"], Col("value", "Amount", "money", 1), wide=True),
      Bar("sectors", "SVA by sector", lambda r: r["sectors"], SECTOR, Col("sva", "SVA", "money", 1, True), sort="down"),
      Dots("dots", "Net spread against EC", lambda r: r["rows"], Col("ecRate", "EC / EAD", "pct", 1), Col("netSpread", "Net spread on EAD", "bp", 0, True), names="name", size=Col("ead", "EAD", "money"), firm="id"),
      Dots("transfer", "Loan spread against transfer price", lambda r: r["rows"], Col("spread", "CDS spread", "bp", 0), Col("loanSpread", "Income / EAD", "bp", 0), names="name", wide=True, firm="id"),
      Bar("weights", "Largest changes to optimised weights", lambda r: sorted((x for x in r["rows"] if x["change"] is not None), key=lambda x: -abs(x["change"]))[:16], NAME, Col("change", "Change in weight", "pct", 1, True), sort="down", wide=True, firm="id", empty="No weights under this cap earn today's net spread"),
      Grid("grid", "Obligors", lambda r: r["rows"], NAME, MONEY("income", "Income", 2), MONEY("cdsCost", "CDS cost", 2), MONEY("expectedLoss", "EL", 2), MONEY("capital", "EC"), Col("raroc", "RAROC", "pct", 1), Col("sva", "SVA", "money", 2, True, total=True), Col("sharpe", "Sharpe ratio", "num", 2), sort="sva", toolbar=True, firm="id"),
      Grid("prices", "Transfer prices and weights", lambda r: r["rows"], NAME, Col("loanSpread", "Income / EAD", "bp", 0), Col("spread", "CDS spread", "bp", 0), Col("cost", "Own cost of risk", "bp", 0), Col("shortfall", "Income less CDS spread", "bp", 0, True), Col("weight", "Weight", "pct", 1), Col("optimised", "Optimised weight", "pct", 1), sort="shortfall", toolbar=True, firm="id"))
