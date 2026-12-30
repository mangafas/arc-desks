"""The cards of calcs/default.py."""
from ..calcs.default import MEASURES
from .common import *


drawn("probabilityOfDefault",
      Figures(Col("riskNeutral", "Risk-neutral PD", "pct", 2), Col("physical", "Physical PD", "pct", 2), Col("annualized", "Annualized PD", "pct", 2), Col("spread", "CDS spread", "bp"), notes={"riskNeutral": lambda r: f"{r['horizon']}-year cumulative", "physical": lambda r: f"{r['horizon']}-year cumulative", "annualized": lambda r: MEASURES[r["measure"]].lower()}, title="Summary"),
      Bar("methods", "PD by method", lambda r: [x for x in r["methods"] if x["pd"] is not None], Col("label", "Method"), Col("pd", "PD", "pct", 2), wide=True),
      Line("line", "Term structure of PD", lambda r: r["curve"], Col("years", "Horizon, years", "num", 0), Col("pd", "Cumulative PD", "pct", 1), "method", date=False, wide=True),
      Grid("grid", "All companies", lambda r: r["rows"], NAME, SECTOR, *(Col(k, f"{name} PD", "pct", 2) for k, name in MEASURES.items()), BP.but(label="CDS spread"), sort="-riskNeutral", toolbar=True, firm="id"))
