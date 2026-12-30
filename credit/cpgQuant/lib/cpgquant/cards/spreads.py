"""The cards of calcs/spreads.py."""
from .common import *


drawn("creditSpread",
      Figures(Col("spread", "CDS spread", "bp"), CHANGE("changed", "Change"), Col("place", "1-year percentile", "pct", 0), Col("sectorMedian", "Sector median", "bp"),
              notes={"spread": lambda r: f"last traded {said(r['lastTraded'])}" if r["lastTraded"] else "never traded", "changed": lambda r: f"{r['change']} trading days", "place": lambda r: f"{r['low']:.0f} to {r['high']:.0f} bp", "sectorMedian": lambda r: r["sector"]}, title="Summary"),
      Line("line", "CDS spread", lambda r: r["path"], Col("day", "Day", "date"), Col("value", "Spread", "bp"), "series", wide=True),
      Bar("methods", "Spread by method", lambda r: [x for x in r["methods"] if x["spread"] is not None], Col("label", "Method"), BP),
      Bridge("decomposition", "Decomposition of the CDS spread", lambda r: r["decomposition"], BP),
      Line("curve", "Generic credit curves", lambda r: r["curves"], Col("years", "Maturity, years", "num", 0), BP, "rating", date=False, wide=True, empty="No fund had published bond prices by then"),
      Grid("grid", "All companies", lambda r: r["rows"], NAME, SECTOR, BP.but(label="CDS"), CHANGE("change", "Change"), Col("changeShare", "Relative change", "pct", signed=True, red=False), Col("place", "1-year percentile", "pct", 0), Col("bond", "Bond", "bp"), Col("equity", "Equity-implied", "bp"), Col("lastTraded", "Last traded", "date"), sort="-spread", toolbar=True, firm="id"),
      Slope("slope", "Sector medians", lambda r: [{"label": x["sector"], "from": x["before"], "to": x["spread"]} for x in r["sectors"]], ("Start of the period", "Now"), BP, wide=True),
      Grid("indexes", "CDS indices, 5 years", lambda r: r["indexes"], Col("index", "Index"), BP, CHANGE("change", "Change").but(digits=1), Col("day", "Traded", "date")))


drawn("cdsBondBasis",
      Figures(Col("basis", "Basis", "bp", signed=True), Col("cds", "CDS spread", "bp"), Col("bond", "Bond spread", "bp"), Col("medianBasis", "Median basis", "bp", signed=True), Col("negative", "Issuers with a negative basis", "num", 0),
              notes={"basis": lambda r: r["name"], "cds": lambda r: said(r["pricesOf"]), "bond": lambda r: r["methodName"], "medianBasis": "all issuers", "negative": lambda r: f"of {len(r['rows'])}"}, title="Summary"),
      Dots("dots", "Bond spread against CDS spread", lambda r: r["rows"], Col("cds", "CDS spread", "bp"), Col("bond", "Bond spread", "bp"), names="name", also=(Col("basis", "Basis", "bp", signed=True),), wide=True, firm="id"),
      Dots("bonds", "Basis by maturity, bond by bond", lambda r: r["bonds"], Col("years", "Maturity, years", "num", 0), Col("basis", "Basis", "bp", signed=True), names="title", wide=True, empty="No bond of this issuer in the funds' reports"),
      Grid("bondGrid", "Bonds of the issuer", lambda r: r["bonds"], Col("title", "Bond"), Col("years", "Maturity, years", "num", 1), Col("price", "Price", "num", 2), Col("fair", "Price at the CDS spread", "num", 2), Col("zspread", "Z-spread", "bp"), Col("pecs", "Par-equivalent CDS", "bp"), Col("basis", "Basis", "bp", signed=True), Col("holdings", "Fund holdings", "num", 0), sort="years", empty="No bond of this issuer in the funds' reports"),
      Grid("grid", "All issuers", lambda r: r["rows"], NAME, SECTOR, Col("cds", "CDS spread", "bp"), Col("bond", "Bond spread", "bp"), Col("basis", "Basis", "bp", signed=True), Col("bonds", "Bonds", "num", 0), sort="basis", toolbar=True, firm="id"))


drawn("cdsLiquidity",
      Figures(Col("frequency", "Days with a trade", "pct", 0), Col("trades", "Trades", "num", 0), Col("size", "Median size", "money", 1), Col("dispersion", "Dispersion", "bp", 1), Col("rank", "Rank by frequency", "num", 0),
              notes={"frequency": lambda r: f"last {said(r['last'])}" if r["last"] else "none", "trades": lambda r: f"{r['used']} in the CDS spread", "dispersion": lambda r: "same day, high less low", "rank": lambda r: f"of {len(r['rows'])} names"}, title="Summary"),
      Bar("months", "Trades a month", lambda r: r["months"], Col("month", "Month"), Col("trades", "Trades", "num", 0), across=False, wide=True),
      Dots("dots", "Frequency against spread", lambda r: r["rows"], BP, Col("frequency", "Days with a trade", "pct", 0), names="name", wide=True, firm="id"),
      Grid("grid", "All names", lambda r: r["rows"], NAME, SECTOR, Col("frequency", "Days with a trade", "pct", 0), Col("trades", "Trades", "num", 0), Col("size", "Median size", "money", 1), Col("dispersion", "Dispersion", "bp", 1), BP, Col("last", "Last trade", "date"), sort="-frequency", toolbar=True, firm="id"),
      Grid("tape", "Latest trades", lambda r: r["tape"], Col("day", "Trade date", "date"), Col("ends", "Maturity", "date"), Col("size", "Size, m", "num", 1), Col("currency", "Currency"), Col("spread", "Spread", "bp"), Col("used", "In the CDS spread"), empty="No trades in the period"))


drawn("riskFreeCurve",
      Figures(Col("two", "2-year", "pct", 2), Col("ten", "10-year", "pct", 2), Col("slope", "2s10s", "bp", signed=True), Col("bills", "3m10y", "bp", signed=True), Col("vasicekError", "Vasicek fit error", "bp", 1), Col("cirError", "CIR fit error", "bp", 1), notes={"two": "par yield", "ten": "par yield", "vasicekError": "root mean square", "cirError": "root mean square"}, title="Summary"),
      Line("line", "Curve", lambda r: r["lines"], Col("years", "Maturity, years", "num", 0), Col("value", "Rate", "pct", 2), "series", date=False, wide=True),
      Grid("grid", "By maturity", lambda r: r["rows"], Col("label", "Maturity"), Col("par", "Par yield", "pct", 2), Col("change", "Change", "bp", 0, True, red=False), Col("zero", "Zero rate", "pct", 2), Col("vasicek", "Vasicek", "pct", 2), Col("cir", "CIR", "pct", 2)),
      Grid("fits", "Fitted parameters", lambda r: r["fits"], Col("model", "Model"), Col("rate", "Short rate", "pct", 2), Col("mean", "Long-run mean", "pct", 2), Col("speed", "Mean reversion a year", "num", 2), Col("rmse", "Fit error", "bp", 1)))
