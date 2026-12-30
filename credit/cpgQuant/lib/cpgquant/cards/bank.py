"""The cards of calcs/bank.py."""
from ..calcs.bank import EL_METHODS
from .common import *


drawn("expectedLoss",
      Figures(Col("expectedLoss", "EL", "money", 1), Col("rate", "EL / EAD", "bp", 0), Col("ead", "EAD", "money"), Col("pd", "PD, EAD-weighted", "pct", 2), Col("stage2", "Obligors in stage 2", "num", 0),
              notes={"expectedLoss": lambda r: EL_METHODS[r["method"]], "ead": lambda r: f"on ${r['committed']:,.0f}m committed", "pd": lambda r: f"{r['pdName']}, one-year"}, title="Summary"),
      Bar("methods", "EL by method", lambda r: r["methods"], Col("label", "Method"), Col("expectedLoss", "EL", "money", 1)),
      Bar("pds", "One-year net EL by PD method", lambda r: r["pds"], Col("label", "PD method"), Col("expectedLoss", "EL", "money", 1)),
      Flow("flow", "If every obligor defaulted", lambda r: r["path"], Col("value", "Amount", "money"), stages=("Commitment", "EAD", "Outcome"), wide=True),
      Bar("sectors", "EL by sector", lambda r: r["sectors"], SECTOR, Col("expectedLoss", "EL", "money", 1), sort="down", wide=True),
      Grid("grid", "Obligors", lambda r: r["rows"], NAME, SECTOR, Col("pd", "One-year PD", "pct", 2), MONEY("ead", "EAD", 0), MONEY("cds", "CDS", 0), MONEY("loss", "Net LGD × EAD", 0), MONEY("expectedLoss", "EL", 2), Col("rate", "EL / EAD", "bp"), Col("stage", "IFRS 9 stage", "num", 0), sort="-expectedLoss", toolbar=True, firm="id"))
