"""The cards of calcs/correlation.py."""
from ..calcs.correlation import COPULAS, WAYS
from .common import *


drawn("trancheExpectedLoss",
      Figures(Col("loss", "Tranche EL", "pct", 1), Col("spread", "Fair spread", "bp", 0), Col("hit", "Probability of a loss", "pct", 1), Col("wiped", "Probability of total loss", "pct", 2), Col("portfolio", "Portfolio EL", "pct", 2), Col("share", "Share of portfolio EL", "pct", 0),
              notes={"loss": lambda r: f"{r['label']}, {COPULAS[r['method']]}", "portfolio": lambda r: f"{r['names']} names"}, title="Summary"),
      Bar("methods", "Tranche EL by method", lambda r: r["methods"], Col("label", "Method"), Col("loss", "Tranche EL", "pct", 1)),
      Bar("tranches", "Standard tranches", lambda r: r["tranches"], Col("label", "Tranche"), Col("loss", "Tranche EL", "pct", 2), across=False),
      Line("correlation", "Tranche EL by asset correlation", lambda r: r["curve"], Col("correlation", "Asset correlation", "pct", 0), Col("loss", "Tranche EL", "pct", 1), "tranche", date=False, wide=True),
      Bar("defaults", "Probability of at least n defaults", lambda r: r["defaults"], Col("n", "Defaults"), Col("chance", "Probability", "pct", 1), across=False, series="series", wide=True),
      Grid("grid", "Portfolio", lambda r: r["rows"], NAME, SECTOR, BP, Col("pd", "Risk-neutral PD to maturity", "pct", 1), sort="-spread", toolbar=True, firm="id"))


drawn("assetCorrelation",
      Figures(Col("correlation", "Asset correlation", "num"), Col("defaultCorrelation", "Default correlation", "num", 3), Col("joint", "Joint one-year PD", "bp", 2), Col("times", "Times the independent PD", "num", 1), Col("r2", "R², first name", "pct", 0), Col("otherR2", "R², second name", "pct", 0),
              notes={"correlation": lambda r: WAYS[r["method"]], "joint": lambda r: f"from PDs of {100 * r['pd']:.2f}% and {100 * r['otherPd']:.2f}%", "r2": lambda r: r["name"], "otherR2": lambda r: r["otherName"]}, title="Summary"),
      Bar("methods", "Asset correlation by method", lambda r: r["methods"], Col("label", "Method"), Col("value", "Asset correlation", "num")),
      Bar("variance", "Variance by factor", lambda r: r["variance"], Col("factor", "Factor"), Col("share", "Share of variance", "pct", 0), across=False, series="series"),
      Heat("sectors", "Correlation between sectors", lambda r: r["sectors"], "a", "b", Col("value", "Correlation", "num"), diverging=True, wide=True, size="high"),
      Line("line", "Default correlation by asset correlation", lambda r: r["curve"], Col("asset", "Asset correlation", "num", 1), Col("value", "Default correlation", "num", 3), date=False, wide=True),
      Grid("grid", "All companies", lambda r: r["rows"], NAME, SECTOR, Col("pair", "Asset correlation with first name", "num"), Col("r2", "R²", "pct", 0), Col("market", "Market", "pct", 0), Col("ofSector", "Sector", "pct", 0), Col("betaMarket", "Market beta", "num"), Col("pd", "One-year physical PD", "pct", 2), sort="-pair", toolbar=True, firm="id"))
