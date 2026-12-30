# figures

A few numbers to know before anything else, large, in a row.

## Answers

- How do we stand, in a few numbers?
- What is the total, and what was it before?
- Which way is each of these numbers going? (with `trail`)

## Not for

- the same number for many names (bar chart, grid)
- more than about six numbers: then none stands out

## Use it well

- One row of the answer per number: `{ "id": "dry", "label": "Beds too dry", "value": 3, "note": "1 last week" }`.
- `unit`, `digits`, `signed` and `red` go in the row, as each number has its own.
- A number says little alone. Put what it was, or what it should be, in `note`.
- `trail` draws a small line under a number: what it was, the oldest first and this one last. It has a scale of its own,
  so don't compare two of them by height.
- `boxes: "plain"` puts each in a box of its own, and `"steps"` leads from one to the next with an arrow. Use it `bare`.
- `flag: true` in a row makes a number orange: it is out of line.
- Put it first on the page, with `wide: true`.
- `value` can be a word or a date. `null` is shown as a dash.
