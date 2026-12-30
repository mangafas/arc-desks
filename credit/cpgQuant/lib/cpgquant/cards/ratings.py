"""The cards of calcs/ratings.py."""
from ..calcs.ratings import LETTER, TOP
from .common import *


drawn("creditRating",
      Figures(Col("agency", "Agency rating"), Col("implied", "Implied rating"), Col("pd", "Five-year physical PD", "pct", 2), Col("gap", "Implied below agency", "num", 0, signed=True, unit="classes"), Col("agree", "Within one class", "pct", 0),
              notes={"agency": lambda r: f"{r['by']}, {r['since']}" if r["since"] else "none, or withdrawn", "implied": lambda r: r["pdName"], "agree": lambda r: f"of {r['both']} companies"}, title="Summary"),
      Line("line", "Agency ratings over time", lambda r: r["path"], Col("day", "Day", "date"), Col("level", "Notches above C", "num", 0), "agency", references=[{"axis": "y", "at": TOP - 9.5, "label": "Investment grade"}], empty="No agency rating of this company is known"),
      Heat("matrix", "Companies by agency and implied rating", lambda r: r["counts"], "agency", "implied", Col("count", "Companies", "num", 0), order={"rows": LETTER[1:], "columns": LETTER[1:]}),
      Grid("actions", "Rating actions", lambda r: r["actions"], Col("day", "Day", "date"), Col("agency", "Agency"), Col("rating", "Rating"), Col("action", "Action"), sort="-day", wide=False, empty="No agency rating of this company is known"),
      Grid("cuts", "Mapping", lambda r: r["mapping"], Col("rating", "Rating"), Col("pd", "Median or historical PD", "pct", 2), Col("count", "Implied, companies", "num", 0), Col("agency", "Agency, companies", "num", 0), wide=False),
      Grid("grid", "All companies", lambda r: r["rows"], NAME, SECTOR, Col("agency", "Agency rating"), Col("implied", "Implied rating"), Col("gap", "Implied below agency, classes", "num", 0, signed=True, red=False), Col("pd", "Five-year physical PD", "pct", 2), BP, sort="-gap", toolbar=True, firm="id"))


drawn("transitionMatrix",
      Figures(Col("stay", "Same rating", "pct", 1), Col("down", "Downgraded", "pct", 1), Col("up", "Upgraded", "pct", 1), Col("default", "Defaulted", "pct", 2), Col("expectedLoss", "One-year expected loss", "pct", 2), Col("unexpectedLoss", "One-year UL", "pct", 2), Col("fromMigration", "UL variance from migration", "pct", 0),
              notes={"stay": lambda r: f"{r['rating']}, {r['horizon']}-year" + (f", {r['behind']:.0f} issuer-years" if r["behind"] else ""), "default": lambda r: None if r["defaults"] else "none in this sample", "expectedLoss": lambda r: f"{r['maturity']}-year {r['rating']} loan", "unexpectedLoss": lambda r: "of par"}, title="Summary"),
      Heat("heat", "Transition probabilities", lambda r: r["rows"], "from", "to", Col("probability", "Probability", "pct", 1), order={"rows": LETTER, "columns": [*LETTER, "Default"]}, wide=True),
      Line("defaults", "Cumulative default rate by starting rating", lambda r: [x for x in r["path"] if x["rating"] not in ("AAA", "AA")], Col("years", "Years", "num", 0), Col("pd", "Cumulative default rate", "pct", 1), "rating", date=False, wide=True, empty="No default in this sample"),
      Grid("migration", "Migration of the loan in one year", lambda r: r["values"], Col("rating", "Rating in a year"), Col("probability", "Probability", "pct", 2), BP.but(label="Index spread"), Col("value", "Change in value", "pct", 1, signed=True)))
