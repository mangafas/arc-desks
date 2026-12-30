# query

A table with the query behind it, to change and run.

## Answers

- What else is in this data, that no tile shows?

## Not for

- the first thing a reader sees: a key with a chart or a grid
- words to look for (words)

## Use it well

- `ask` names an arc and a key of type `sqlite`. It opens with that key's own query and what it answers, so it is never empty.
- A query sees only that arc's rows. In `home.json` the key's backing has the `.sqlite3` file as `location` and a `scope`: for each
  table, the column that holds the arc's id. `"scope": { "plants": "garden" }` lets the arc `north` see the rows of `plants`
  where `garden` is `north`. A table without a scope isn't there. For one arc over everything, give each table a column with
  that one id.
- `queries` are a few to start from: `[{ "label": "Plants by bed", "source": "select ..." }]`. They teach the tables better than a
  text does.
- Say which tables and columns there are in a `grid` beside it, or in a `record`.
- Its own query can be run by who may pin (Participant). Nothing it does changes the data.
