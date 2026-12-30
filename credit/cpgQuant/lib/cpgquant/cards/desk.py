"""The cards of calcs/desk.py."""
from datetime import date

from .common import *

THOUSANDS = lambda id, label, digits=2, **more: Col(id, label, "num", digits, True, unit="$k", **more)


drawn("cdsUpfront",
      Figures(Col("upfront", "Upfront", "money", 3, True), Col("points", "Points upfront", "pct", 2, True), Col("cash", "Cash settlement", "money", 3, True), Col("rpv01", "RPV01", "num"), THOUSANDS("cs01", "CS01"), THOUSANDS("ir01", "IR01"), THOUSANDS("rec01", "Rec01"), Col("jtd", "JTD", "money", 1, True),
              notes={"upfront": lambda r: "the buyer pays" if r["upfront"] > 0 else "the buyer receives", "points": lambda r: f"at {r['spread']:.0f} bp, to {date.fromisoformat(r['ends']):%-d %b %Y}", "cash": lambda r: f"after {1e3 * r['accrued']:.0f}k accrued", "rpv01": lambda r: "years"}, title="Summary, protection buyer"),
      Line("line", "Points upfront by CDS spread", lambda r: r["lines"], Col("spread", "CDS spread", "bp"), Col("points", "Points upfront", "pct", 1, True), "coupon", date=False, references=[{"axis": "y", "at": 0, "label": "Par"}], wide=True),
      Grid("grid", "All companies", lambda r: r["rows"], NAME, SECTOR, Col("spread", "CDS spread", "bp"), Col("points", "Points upfront", "pct", 2, True), Col("rpv01", "RPV01", "num"), THOUSANDS("cs01", "CS01 per $10m"), Col("jtd", "JTD per $10m", "money", 2, True), sort="-spread", toolbar=True, firm="id"))


drawn("markToMarket",
      Figures(Col("total", "MTM, net", "money", 1, True), Col("loans", "Loans", "money", 1, True), Col("cds", "CDS", "money", 1, True), Col("price", "Loan price", "num"), Col("below", "Loans below par", "num", 0),
              notes={"loans": lambda r: f"on ${r['committed']:,.0f}m committed", "cds": lambda r: f"on ${r['notional']:,.0f}m notional", "price": lambda r: "per 100 committed", "below": lambda r: f"of {len(r['rows'])}"}, title="Summary"),
      Bar("sectors", "Net MTM by sector", lambda r: r["sectors"], SECTOR, Col("net", "Net MTM", "money", 1, True), sort="up", wide=True),
      Bar("bars", "Lowest loan MTM by obligor", lambda r: r["worst"], NAME, Col("loans", "Loan MTM", "money", 1, True), sort="up", firm="id"),
      Dots("dots", "Loan price against CDS spread", lambda r: r["rows"], Col("spread", "CDS spread", "bp"), Col("price", "Loan price", "num", 1), names="name"),
      Grid("grid", "Loans", lambda r: r["rows"], NAME, Col("kind", "Kind"), MONEY("committed", "Committed", 0), MONEY("drawn", "Drawn", 0), Col("ends_on", "Maturity", "date"), Col("margin_bp", "Margin", "bp"), Col("spread", "CDS spread", "bp"), Col("price", "Price", "num"), Col("mtm", "MTM", "money", 2, True, total=True), sort="mtm", toolbar=True, firm="company"),
      Grid("contracts", "CDS contracts", lambda r: r["contracts"], NAME, Col("notional", "Notional", "money", 0, total=True), Col("ends", "Maturity", "date"), Col("coupon", "Coupon", "bp"), Col("spread", "CDS spread", "bp"), Col("value", "MTM", "money", 2, True, total=True), sort="ends", toolbar=True, firm="company"))


drawn("cs01",
      Figures(THOUSANDS("net", "Net CS01", 0), THOUSANDS("loans", "Loan CS01", 0), THOUSANDS("cds", "CDS CS01", 0), Col("hedged", "CS01 hedged", "pct", 0), Col("worst", "Largest net JTD", "money", 1, True), Col("jtdHedged", "JTD hedged", "pct", 0),
              notes={"worst": lambda r: r["worstName"], "jtdHedged": lambda r: "all obligors together"}, title="Summary"),
      Bar("maturities", "CS01 by maturity", lambda r: long(r["buckets"], "maturity", {"loans": "Loans", "cds": "CDS"}), Col("maturity", "Years to maturity"), THOUSANDS("value", "CS01", 0), across=False, series="series"),
      Bar("sectors", "Net CS01 by sector", lambda r: r["sectors"], SECTOR, THOUSANDS("net", "Net CS01", 0), sort="up"),
      Bar("jumps", "Largest net JTD by obligor", lambda r: sorted(r["rows"], key=lambda x: x["jtd"])[:15], NAME, Col("jtd", "Net JTD", "money", 0, True), sort="up", wide=True, firm="id"),
      Grid("grid", "Obligors", lambda r: r["rows"], NAME, SECTOR, Col("spread", "CDS spread", "bp"), THOUSANDS("loans", "Loan CS01", 1, total=True), THOUSANDS("cds", "CDS CS01", 1, total=True), THOUSANDS("net", "Net CS01", 1, total=True), Col("loanJtd", "Loan JTD", "money", 1, True), Col("cdsJtd", "CDS JTD", "money", 1, True), Col("jtd", "Net JTD", "money", 1, True), sort="net", toolbar=True, firm="id"))


drawn("hedgeRatio",
      Figures(Col("notional", "Hedge", "money", 1), Col("ratio", "Hedge ratio", "pct", 0), Col("beta", "Beta", "num"), Col("effectiveness", "Hedge effectiveness", "pct", 0), Col("jtd", "Residual JTD", "money", 1, True),
              notes={"notional": lambda r: r["hedgeName"], "ratio": lambda r: "of the commitment", "beta": lambda r: r["betaNote"], "jtd": lambda r: f"{r['loanJtd']:,.1f}m unhedged"}, title="Summary"),
      Bar("bars", "Hedge by method", lambda r: r["methods"], Col("label", "Method"), Col("notional", "Hedge", "money", 0)),
      Bar("left", "Weekly P&L volatility after the hedge", lambda r: r["left"], Col("label", "Method"), Col("volatility", "P&L volatility", "num", 0, unit="$k")),
      Line("line", "P&L by CDS spread, single-name hedges", lambda r: r["curve"], Col("spread", "New CDS spread", "bp"), Col("pnl", "P&L", "money", 2, True), "series", date=False, references=[{"axis": "y", "at": 0, "label": "Zero"}], wide=True),
      Dots("dots", "Five-day changes against the hedge", lambda r: r["weeks"], Col("hedge", "Hedge, bp (equity: %)", "num", 1, True), Col("company", "Obligor's CDS spread", "bp", 1, True), names="id"),
      Bar("accounting", "P&L by accounting basis", lambda r: r["accounting"], Col("what", "P&L"), Col("money", "P&L", "money", 2, True)),
      Grid("grid", "Residual risk", lambda r: r["methods"], Col("label", "Method"), THOUSANDS("cs01", "Residual CS01", 1), Col("jtd", "Residual JTD", "money", 1, True), Col("beta", "Beta", "num", red=False), Col("correlation", "Correlation with the obligor", "num", red=False)))
