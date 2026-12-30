"""The cards of calcs/relative.py."""
from .common import *


drawn("relativeValue",
      Figures(Col("wide", "Names over 25% wide", "num", 0), Col("tight", "Names over 25% tight", "num", 0), Col("r2", "R²", "pct", 0), Col("pnl", "Backtest P&L a period", "bp", 1, True), Col("net", "After costs", "bp", 1, True), Col("t", "t-statistic", "num", 1, True), Col("hit", "Hit rate", "pct", 0),
              notes={"wide": lambda r: f"of {len(r['rows'])}", "r2": lambda r: "log spread", "pnl": lambda r: f"{r['periods']} periods of {r['weeks']} week{'s' if r['weeks'] > 1 else ''}" if r["periods"] else "too few periods", "t": lambda r: "before costs"}, title="Summary"),
      Dots("dots", "CDS spread against fair spread", lambda r: r["rows"], Col("fair", "Fair spread", "bp"), BP, names="name", series="sector", wide=True, firm="id"),
      Line("line", "Cumulative backtest P&L", lambda r: long(r["backtest"], "day", {"gross": "Before costs", "net": "After costs"}), Col("day", "Day", "date"), Col("value", "P&L", "bp", 0, True), "series", references=[{"axis": "y", "at": 0, "label": "0"}], wide=True, empty="No backtest: it needs twelve periods with twenty names. Shorten the holding period, or count names that did not trade"),
      Grid("grid", "All names", lambda r: r["rows"], NAME, SECTOR, BP, Col("fair", "Fair spread", "bp"), Col("residual", "Residual", "pct", 0, True, red=False), Col("z", "Residual, z-score", "num", 1, True, red=False), *(Col(k, f"{v}, residual", "pct", 0, True, red=False) for k, v in (("byRegression", "Regression"), ("byRating", "Rating"), ("bySector", "Sector"), ("byEquity", "Equity"))), Col("lastTraded", "Last traded", "date"), sort="-residual", toolbar=True, firm="id"),
      Grid("halves", "Backtest by half", lambda r: r["halves"], Col("half", "Half"), Col("pnl", "P&L a period", "bp", 1, True), Col("t", "t-statistic", "num", 1, True), Col("names", "Names a period", "num", 0), wide=False, empty="No backtest"))
