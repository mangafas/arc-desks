"""The cards of calcs/evaluated.py."""
from ..calcs.evaluated import BENCHMARKS, ERRORS, EVALUATED
from .common import *

CHARTS = EVALUATED["charts"]
ERROR, SILENT = Col("value", "Average error", "pct", 1), Col("age", "Trading days since the last trade")
SHIFT = lambda id, label: Col(id, label, "pct", 1, signed=True)


def model_in_words(r):
    """The model as a formula, with the coefficients of the month and this company's own numbers."""
    b = [c["coefficient"] for c in r["coefficients"]]
    names = [r["index"], "all other CDS", "sector CDS", "share price"]
    terms = " ".join(f"{'−' if v < 0 else '+' if i else ''} {abs(v):.2f} × Δ {n}".strip() for i, (v, n) in enumerate(zip(b, names)))
    since = "that evening" if r["age"] == 0 else f"{r['age']} trading day{'s' * (r['age'] != 1)} ago"
    span = f", and the next trade between {r['low']:.0f} and {r['high']:.0f} bp with a chance of {r['confidence']:.0%}" if r["low"] is not None else ""
    return "\n".join([
        f"**Δ spread = {terms}**", "",
        f"Each Δ is a log change since the company's last trade. The coefficients β are those of {r['month']}. They minimise Σ (y − xβ)² + λ Σ (σβ)² over {r['fitted']:,} changes between trades, where σ is the standard deviation of an input and λ = {r['penalty']:,.0f}. There is no constant, so when nothing moves the spread stays at its last trade.", "",
        f"**{r['name']}** last traded at {r['last']:.1f} bp on {said(r['lastTraded'])}, {since}. The model puts it at **{r['spread']:.1f} bp**{span}. The index fill says {r['fill']:.1f} bp.", "",
        f"**Test.** On {r['tested']:,} later trades, from {r['testedFrom']} to {r['testedTo']}, its average error is {r['errors']['model']:.1%}. The index fill's is {r['errors']['fill']:.1%} and that of the unchanged last trade {r['errors']['last']:.1%}."])


drawn("evaluatedSpread",
      Words("model", "Model", model_in_words),
      Bridge("steps", "1. Estimate: from the last trade to now", lambda r: r["steps"], BP.but(digits=1), note=CHARTS["steps"]),
      Line("line", "1. Estimate: day by day", lambda r: long(r["path"], "day", {"spread": "Evaluated", "fill": BENCHMARKS["fill"]}), Col("day", "Day", "date"), Col("value", "Spread", "bp"), "series", note=CHARTS["line"]),
      Bar("silence", "2. Data: days without a trade", lambda r: r["silence"], SILENT, Col("share", "Share of company-days", "pct", 0), across=False, note=CHARTS["silence"]),
      Line("inputs", "2. Data: spread change by input", lambda r: r["inputs"], SHIFT("move", "Change of the input"), SHIFT("change", "Change of the spread"), "input", date=False, note=CHARTS["inputs"]),
      Line("refits", "3. Fit: coefficients by month", lambda r: r["refits"], Col("month", "Month"), Col("coefficient", "Coefficient", "num", 2), "input", date=False, note=CHARTS["refits"]),
      Line("trace", "3. Fit: ridge trace", lambda r: r["trace"], Col("penalty", "Penalty λ"), Col("coefficient", "Coefficient", "num", 2), "input", date=False, note=CHARTS["trace"]),
      Line("fit", "4. Walk-forward test: expected and actual change", lambda r: r["fit"], SHIFT("expected", "Expected change"), SHIFT("actual", "Average change that came"), "series", date=False, note=CHARTS["fit"]),
      Bar("ages", "4. Walk-forward test: error by days since the last trade", lambda r: long(r["ages"], "age", ERRORS), SILENT, ERROR, across=False, series="series", note=CHARTS["ages"]),
      Line("months", "4. Walk-forward test: error by month", lambda r: long(r["months"], "month", ERRORS), Col("month", "Month"), ERROR, "series", date=False, wide=True, note=CHARTS["months"]),
      Ranges("range", "5. Range: test errors by days since the last trade", lambda r: [{"label": x["age"], "low": x["low"], "high": x["high"], "value": x["middle"]} for x in r["ages"] if x["low"] is not None], SHIFT("error", "Test error"), note=CHARTS["range"]),
      Bar("held", "5. Range: how often it held", lambda r: long([x | {"asked": r["confidence"]} for x in r["ages"]], "age", {"held": "Held", "asked": "Asked for"}), SILENT, Col("value", "Trades inside", "pct", 0), across=False, series="series", note=CHARTS["held"]),
      Figures(Col("spread", "Evaluated spread", "bp"), Col("fill", "Index fill", "bp"), Col("last", "Last trade", "bp"), Col("age", "Trading days since", "num", 0), Col("cut", "Change in average error", "pct", 0, signed=True, red=False),
              notes={"spread": lambda r: f"{r['confidence']:.0%} range {r['low']:.0f} to {r['high']:.0f} bp" if r["low"] is not None else "traded that day" if r["age"] == 0 else "silent for too long to give a range", "fill": lambda r: "what other calculations use", "last": lambda r: said(r["lastTraded"]), "cut": lambda r: f"against the index fill, {r['tested']:,} trades"}, title="Summary", card=False),
      Grid("grid", "All companies", lambda r: r["rows"], NAME, SECTOR, Col("lastTraded", "Last traded", "date"), Col("age", "Trading days since", "num", 0), Col("last", "Last trade", "bp"), Col("fill", "Index fill", "bp"), BP.but(label="Evaluated"), CHANGE("apart", "Evaluated less fill").but(digits=1), Col("low", "Range low", "bp"), Col("high", "Range high", "bp"), sort="-age", toolbar=True, firm="id", card=False))
