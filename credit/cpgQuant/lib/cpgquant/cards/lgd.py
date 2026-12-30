"""The cards of calcs/lgd.py."""
from ..calcs.lgd import INDEPENDENT
from .common import *


drawn("lossGivenDefault",
      Figures(Col("shown", "Spread-implied LGD", "pct", 0), Col("pd", "Risk-neutral PD", "pct", 1), Col("spread", "CDS spread", "bp"), Col("q95", "95th percentile LGD", "pct", 0),
              notes={"shown": lambda r: "above 100%, so this PD is too low for the spread" if r["implied"] is not None and r["implied"] > 1 else None, "pd": lambda r: f"5-year cumulative, {INDEPENDENT[r['pdMethod']]}", "q95": lambda r: f"beta, mean {r['mean']:.0%}"}, title="Summary"),
      Bar("methods", "LGD by method", lambda r: r["methods"], Col("label", "Method"), Col("lgd", "LGD", "pct", 0)),
      Bar("bases", "Recovery rate by basis", lambda r: r["bases"], Col("basis", "Basis"), Col("recovery", "Recovery rate", "pct", 0), empty="No fund reported a bond of this company"),
      Line("distribution", "LGD distribution", lambda r: r["density"], Col("lgd", "LGD", "pct", 0), Col("density", "Density", "num"), date=False, wide=True),
      Grid("grid", "All companies", lambda r: r["rows"], NAME, SECTOR, Col("implied", "Spread-implied LGD", "pct", 0), Col("pd", "Risk-neutral PD", "pct", 1), BP.but(label="CDS spread"), sort="implied", toolbar=True, firm="id"))
