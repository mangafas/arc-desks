# cpgQuant: credit calculations on real prices

Each calculation is an arc, such as `cpgQuant.creditSpread`. It has settings, an answer, charts and tables, and a card for people. No model is used: the same settings always give the same digits.

## Find one, run it

1. `cpgQuantFind {"words": "PD"}` on `cpgQuant` lists the calculations that fit, best first.
2. `cpgQuantPage` on one of them says what it answers, its settings and when not to trust it.
3. `cpgQuantRun` on it gives the numbers: `{"company": "Ford"}`, or `{"setup": "downturn"}` where the page names a setup.

| Topic | Asks such as |
|---|---|
| `market` | Is this CDS wide, does it trade, where would it trade now, and how does it stand against the bond? |
| `loss` | What are EL, EC, RWA and RAROC, and which obligors use them? |
| `credit` | What is the PD, by each method? What are the distance to default, the Z-score, the leverage and the rating? How do ratings migrate, and who is likely to be downgraded? Are the PDs calibrated, and how correlated are two obligors? |
| `desk` | What is the upfront on a CDS? What are the MTM, CS01 and JTD of the book, and how much CDS hedges a loan? |

## Put one on a desk

- **A whole card:** `cpgQuant.economicCapital/cpgQuantCard` is a page of the kit. Name it in `sidebar.json` or in a tile's `opensPage`. A person turns its settings, and the page's address keeps them.
- **One chart on a page of yours:** `cpgQuantTile {"view": "curve", "setup": "downturn"}` answers with the tile. Paste it into the page. Replace a value with `"$company"` to let another tile steer it.
- **A panel for settings:** `cpgQuantSettings` gives the rows of the kit's `settings` component.
- **Ready pages** on `cpgQuant`: `cpgQuantDesk`, `cpgQuantCompany` for one company, `cpgQuantCatalogue` for a gallery of all of them, and `cpgQuantVisuals` for every way to draw an answer. For the sidebar's search, use `cpgQuantFind`.

- **A view on a page people made:** `cpgQuantViews {"calculation": "economicCapital"}` says what can be drawn and how. `cpgQuantViewSave` adds it to a page of the desk, which stands under `cpgQuantMine`. People do the same on `cpgQuantMake`.

Rows of a chart come from `cpgQuantDraw`, from the same answer as `cpgQuantRun`. So a card and an agent never differ.

## Know before you use a number

- **What is real.** Companies, swap trades, rates, shares, accounts and ratings are real. The loan book and its hedges are invented. Each answer says in `basis` which it uses.
- **The day.** `day` means the morning of that day: only what was known by the evening before counts. The market runs from September 2024 to the last refresh. The loan book runs from July 2025 to 24 December 2026.
- **Units.** Money in millions, spreads in basis points. Chances, shares and rates are fractions in `cpgQuantRun` (0.01 is 1%) and percent in `cpgQuantDraw`.
- **Show the assumptions.** Every answer carries them, with what it was made from. Two answers with the same `madeFrom` and `args` are the same answer.
- **A risk-neutral PD is not a forecast.** It includes the default risk premium. `cpgQuant.probabilityOfDefault` gives either measure, by any of its methods.

## What is thin

- **Ratings** of S&P, Moody's and Fitch are what company filings state, for about 70 companies, and may be months old. The other 22 or so keep the Egan-Jones rating of December 2024. Only Egan-Jones has a free history, so transition matrices and the downgrade model rest on it, and learn mostly from the 2020 pandemic.
- **No real defaults.** Free data has none for these companies, so models are tested on rating cuts instead.
- **One spread a company.** Trades are mostly five-year contracts, so other years use the same spread.
- **Days without a trade.** About two in three. The spread then moves with a bond index that is a day late. `cpgQuant.evaluatedSpread` estimates it better and shows its test, but no other calculation uses it yet.
- **Gaps.** Nine companies file no accounts in the US, and five have no share price here. The card then says so.
- **Bond prices** come from what funds report, about two months late. The newest are of July 2026.
- **Share prices and the ICE bond indexes have terms of their own**, from Yahoo and from ICE through FRED. The licence of this code does not cover them.

## The data and the code

`cpgQuantData` reads the market history with one SELECT, and lists its tables without one.

```python
from cpgquant import run, CALCS        # lib/ under this bag. Needs numpy and scipy
run("economicCapital", day="2026-11-13", confidence=0.999)["result"]["capital"]

from cpgquant.evaluator import Evaluator
from cpgquant.market import Market
model = Evaluator(Market())                            # the evaluated CDS spread, fitted once
model.on("2026-06-30")                                 # every company that evening
model.history("DAL", "2026-01-01", "2026-06-30")       # one company, day by day
```

Formulas are from Bohn and Stein, *Active Credit Portfolio Management in Practice*.
