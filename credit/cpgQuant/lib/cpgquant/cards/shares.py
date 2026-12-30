"""The cards of calcs/shares.py."""
from ..calcs.shares import STATEMENT
from .common import *

SHOWN = {"leverage": Col("leverage", "Debt / EBITDA", "num", 1, unit="x"), "netLeverage": Col("netLeverage", "Net debt / EBITDA", "num", 1, unit="x"), "coverage": Col("coverage", "EBITDA / interest", "num", 1, unit="x"), "ebitCoverage": Col("ebitCoverage", "EBIT / interest", "num", 1, unit="x"),
         "fcfToDebt": Col("fcfToDebt", "FCF / debt", "num", 0, unit="%"), "margin": Col("margin", "EBITDA margin", "num", 0, unit="%"), "liabilities": Col("liabilities", "Liabilities / assets", "num", 0, unit="%"), "currentRatio": Col("currentRatio", "Current ratio", "num", 2)}


drawn("distanceToDefault",
      Figures(Col("dd", "DD", "num", 1), Col("assetValue", "Asset value", "num", 0, unit="m"), Col("defaultPoint", "Default point", "num", 0, unit="m"), Col("volatility", "Asset volatility", "pct", 0), Col("agreement", "Rank correlation with CDS", "num", red=False, help="Spearman, across all companies. -1 is full agreement"),
              notes={"dd": lambda r: f"{r['otherDd']:.1f} by {r['otherMethod']}" if r["otherDd"] is not None else None, "assetValue": lambda r: r["currency"], "defaultPoint": lambda r: r["currency"], "agreement": lambda r: f"{r['companies']} companies"}, title="Summary"),
      Line("line", "DD over time", lambda r: r["path"], Col("day", "Day", "date"), Col("dd", "DD", "num", 1), wide=True),
      Dots("dots", "DD against CDS spread", lambda r: r["rows"], Col("dd", "DD", "num", 1), BP, names="name", series="sector", wide=True, firm="id"),
      Grid("grid", "All companies", lambda r: r["rows"], NAME, SECTOR, Col("dd", "DD", "num", 1), Col("cushion", "Asset value / default point", "num"), Col("volatility", "Asset volatility", "pct", 0), Col("shareVolatility", "Equity volatility", "pct", 0), BP, sort="dd", toolbar=True, firm="id"))


drawn("zScore",
      Figures(Col("z", "Z", "num"), Col("zone", "Zone"), Col("rank", "Rank in sector, lowest first", "num", 0), Col("agreement", "Rank correlation with CDS", "num", red=False, help="Spearman, across all companies. -1 is full agreement"),
              notes={"z": lambda r: f"accounts to {r['at']}", "zone": lambda r: f"distress below {r['low']}, safe above {r['high']}", "rank": lambda r: f"of {r['peers']} in {r['sector'].lower()}, median {r['sectorMedian']:.2f}", "agreement": lambda r: f"{len(r['rows'])} companies"}, title="Summary"),
      Bar("parts", "Contribution of each ratio", lambda r: r["parts"], Col("part", "Ratio"), Col("points", "Weight × ratio", "num", signed=True)),
      Line("line", "Z over time", lambda r: r["path"], Col("day", "Month end", "date"), Col("z", "Z", "num"), empty="No month in this window has every input"),
      Dots("dots", "Z against CDS spread", lambda r: r["rows"], Col("z", "Z", "num", 1), BP, names="name", series="sector", wide=True, firm="id"),
      Grid("grid", "All companies", lambda r: r["rows"], NAME, SECTOR, Col("z", "Z", "num"), Col("zone", "Zone"), *(Col(k, v, "num") for k, v in (("WC_TA", "WC/TA"), ("RE_TA", "RE/TA"), ("EBIT_TA", "EBIT/TA"), ("equity", "Equity/TL"), ("Sales_TA", "Sales/TA"))), BP, sort="z", toolbar=True, firm="id"))


drawn("financialRatios",
      Figures(*SHOWN.values(), notes={k: (lambda k: lambda r: f"sector median {r['medians'][k]:.{SHOWN[k].digits}f}" if r["medians"][k] is not None else None)(k) for k in SHOWN}, title="Last twelve months, against the sector"),
      Line("line", "Ratio over time", lambda r: r["path"], Col("day", "Month end", "date"), Col("value", "Ratio", "num", 1), "ratio", empty="The filings do not give this ratio"),
      Bar("peers", "Ratio by company in the sector", lambda r: r["peers"], Col("name", "Company"), Col("value", "Ratio", "num", 1), sort="down"),
      Bar("flows", "EBITDA, capex and interest by year", lambda r: long(r["statement"][::-1], "period", {k: STATEMENT[k] for k in ("ebitda", "capital_spending", "interest")}), Col("period", "Period"), Col("value", "Millions", "num", 0), across=False, series="series", wide=True, empty="The filings do not give these amounts"),
      Dots("dots", "Ratio against CDS spread", lambda r: r["dots"], Col("value", "Ratio", "num", 1), BP, names="name", series="sector", wide=True, firm="id"),
      Grid("statement", "Amounts by year, millions", lambda r: r["statement"], Col("period", "Period"), *(Col(k, v, "num", 0) for k, v in STATEMENT.items())),
      Grid("grid", "All companies", lambda r: r["rows"], NAME, SECTOR, *SHOWN.values(), BP, Col("at", "Accounts to", "date"), sort="-leverage", toolbar=True, firm="id"))
