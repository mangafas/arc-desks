# Data page

## Answers

- Where does every number on this desk come from, and can it be trusted?
- What is late, missing or there twice?
- Which row is behind this?

## Not for

- a desk of its own: it is the last page of one
- Real decisions. The ferry company, its rows and its sources are invented

## Use it well

Three tabs, each with a count that a key answers, so it stays true. **Sources** is where data comes from, **Flow and audit** what
is made of it and what is wrong with it, **Data** the rows themselves.

- Give every tile the same `marks` in the same order. Here green is real, blue is worked out and purple is the company's own.
- The tube map stands at the end of the second tab. What it shows as trouble is in the register and the exceptions too.
- A control is a check that code runs. Leave out what no code checks. Here each count, delay and control is worked out from
  the rows, and so are the exceptions: they are the controls that failed.
- A press on a feed or on a stop opens its table in the third tab, as both set `table`.
- Answers to exceptions last only on screen here. In your own desk set `keeps: true` on the queue, so that each is saved with
  who gave it, and add a `reply` with `about: "$exception"` for the reason.
- For your own rows, `kit.tables kitGuide` has a key that reads an SQLite file.
