# cpgData: something real to work on

{{companies}} real companies, {{days}} business days from 1 July 2025 to 24 December 2026, and one invented bank that lends to them. The companies, their swap prices, filings, ratings and credit lines are real. **The bank, its people, loans, hedges, limits, quotes, notes and decisions are made up. No real bank holds these positions.** What a company does towards this bank, such as drawing or refusing a sale, is made up as well, except where the table below says otherwise.

## What is real about the loans

Every loan says so itself, fact by fact, in `loan_basis`. By the commitments that stood on the last day:

| Fact | Real | Estimated | Invented |
|---|---|---|---|
{{BASIS}}

*Real* names the filing it was read in. A *real* size of our share is what one lender promised in a credit agreement on file; that this bank held such a seat is made up. *Estimated* follows the size of the real line and what lenders of that kind usually hold. How much the bank hedges, about {{p1}} percent, was set beside what three large banks report (`bank_hedging`): 1 to 2 percent at two of them, about 7 at the third for ordinary companies.

## Start from what you have

- **A moment in the job:** ask `cpgDataFrom` with `{"id": "limitBreach"}`. It names what must be on hand, what arrives late or wrong, a day to start from, the data and a query that runs.
- **A company:** `cpgDataFrom` with `{"id": "Oracle"}`.
- **A morning:** `cpgDataBook` with `{"day": "2026-03-10"}`. Add `"company"` for loans and contracts one by one, and for what treasury and risk show instead.
- **"What changed?":** `cpgDataChanges` with `{"from": "2025-10-31", "to": "2025-11-28"}`.
- **"What did we know?":** `cpgDataKnown` with `{"company": "WHR", "at": "2025-07-29 09:55"}`.
- **Your own question:** `cpgDataTables` for the names, then `cpgDataQuery` with `{"sql": "..."}`.
- **"Where does this row come from?":** `cpgDataTrace`.
- **Words:** `cpgDataFrom` with `{"id": "dividend cut"}` searches notes, decisions and announcements.

## Five things to know before you use a number

1. **Two dates.** `about_on` is the day it is about, `known_on` when the bank had it. For the morning of a day, take `known_on` before that day.
2. **Most prices are not trades.** Only {{pct}} percent of company-days have a trade behind them ({{traded}} days). The other {{filled}} are marked `filled` or `opening` in `spread_day.kind`.
3. **The desk's mark is not the market.** `mark_day` is what the desk used, `spread_day` what the trades say. Until 17 October 2025 a mark stood still until the next trade.
4. **The loan system is not the only one.** Treasury and risk show other numbers for some loans on some evenings. `system_difference` says which and why. The book here is the loan system.
5. **Hedge results and loan changes do not add up to a profit.** The first is in the accounts, the second is the desk's estimate and is not.

## How big it is

{{tables}} tables, {{mb}} MB. Real: {{trades}} trade reports of which {{used}} went into prices, {{ann}} company announcements, ratings from filings, bond prices from funds, all from {{files}} raw files. Invented: commitments of {{c0}} billion at the start and {{c1}} at the end, {{d1}} billion drawn, protection on {{p0}} percent of commitments rising to {{p1}}, a hedge result of {{pn}} million over the eighteen months, {{orders}} orders, {{sales}} loan sales, {{dec}} decisions with their reasons and {{notes}} notes.

The bank makes ordinary mistakes: things are entered late or twice, a hedge outlives its loan, another runs out unseen, sales wait. Its own notes say so when somebody notices. There is no list of right answers.

The year 2026 in short: Oracle borrows and widens, oil jumps in March, Paramount wins Warner and closes in October, Whirlpool moves its lenders to a secured line and its unsecured bonds fall to 58 cents, and by December everybody asks how much of the lending is one bet on data centres.

## The moments

| Moment | Ask | A day to start from |
|---|---|---|
{{MOMENTS}}

## The data

Each has a page (`cpgDataPage`): why it is here, what it can and cannot tell, what was left out, where it came from. `cpgDataServes` leads to the moments; `cpgDataFor` on a moment leads back.

| What | Ask | Tables |
|---|---|---|
{{DATASETS}}

## What is missing

{{GAPS}}

## Closed doors

{{CLOSED}}

## How far to trust it

- **Which side of the coupon a trade is on was inferred.** The reports give no sign. Bond prices reported by funds agree with the result for almost every company. American Airlines is the least sure. For DXC and Lufthansa in 2026 the first reading was turned round (`side_change`), and `cpgQuant` uses the same prices.
- **A spread here is good to a few basis points, not to one.** Flat hazard rate, 40 percent recovery, a small fixed slope to five years. Look at `trades` before you believe a jump: some rest on one trade.
- **A rating is what a filing said on its date.** Between two filings a change can hide.
- **The bank follows the workflows bag, and that bag is mostly inference about the job.** What the desk does here is no evidence of how a desk works.

What still looks wrong to a sceptical portfolio manager:

- **Nobody failed.** That is what happened to these companies. Until February 2026 the hedges mostly lose their premium.
- **Still tidy.** Treasury and risk now differ from the book, but always for a reason you can look up. Most orders get done.
- **Small tickets.** Protection is bought in contracts of 5 to 30 million, 8 on average. A large bank would deal in larger ones and less often.
- **Routine reasons repeat.** What happens on about 170 of the days was written one by one around real events. The other decisions come from a few patterns, filled with that day's numbers.
- **Drawings are quiet.** Few companies say what they drew. Where one does, the bank's share follows; the days in between are invented.
- **Strong borrowers' credit lines are sold too easily.** In life few investors want an undrawn line.

This is the second version. The first covered July to December 2025.
