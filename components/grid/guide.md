# grid

A table to look things up in: search, sort, group with subtotals.

## Answers

- What exactly is there, record by record?
- Which ones are behind this number?

## Not for

- seeing a pattern at a glance (chart, heatmap)
- fewer than three rows of one number each

## Use it well

- The first column names the row and stays in view on a narrow screen.
- Set `kind: "number"` on every measure, so it lines up right and sorts by size.
- A number below zero is red. `red: false` on a column stops that, such as where a fall is good.
- `total: true` only where adding up makes sense. Never on a rate or an average.
- `toolbar: true` with more than about fifteen rows. `groups` lists what a reader may group by; `view.groupBy` is how it
  starts: one column, or several for groups inside groups, outermost first.
- `marks` puts a coloured square before each name, with a key above: `{ "column": "kind", "kinds": [{ "id": "real", "label":
  "Real" }, …] }`. Give the same kinds in the same order on every tile, so that a colour means one thing.
- `flag` on a column names another that is true where the value is out of line. It is orange there.
- `view.sort` starts it in the order that matters, not the order it came in.
- A column is as wide as what it holds, and its header takes two lines where there is little room.
- What still doesn't fit is drawn smaller, all of it, until it does. It never scrolls. More than about seven columns need
  `wide: true`. Hide the ones few people need.
- It is as tall as all its rows, so put a long one last. Past 500 rows a button brings the next 500.
- `opens` on a column makes each name in it a link to the page of that thing: `ask kit.page kitGuide`. `help` is a tooltip on
  its header.

Not tried with more than a few hundred rows.
