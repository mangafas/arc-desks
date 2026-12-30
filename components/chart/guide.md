# chart

Lines, bars or dots, by `mark`.

## Answers

- How did it change over time? (line)
- Which is biggest, and by how much? (bar)
- How do two or three groups compare, name by name? (bar with `series`)
- Do two measures go together, and who stands apart? (scatter)

## Not for

- two sets of names against each other (heatmap)
- exact values of many records (grid)
- two measures of different units on one axis: use two tiles

## Use it well

- **line**: `x` is a date (`scale: "date"`), `series` splits the rows. All lines but two are grey: choose them with
  `highlight`. Dates are days. For hours, or for weeks by name, use `scale: "category"` with rows in order.
- **a missing value**: keep its row, with `null` as the value. The line stops there and starts again after it. Never fill in
  a 0, and never leave the row out: the line would run straight across.
- **a long line**: `window` adds the whole of it small beneath, to drag on, and lengths to jump to:
  `[{ "label": "A month", "steps": 30 }]`, counted in dates back from the last. For more than about sixty dates.
- **bar**: `x` is the category (`scale: "category"`) and `y` the measure, one row per bar. With names longer than a word
  add `across: true`: the names go down the left. `x` stays the category. `sort: "down"` unless the names have an order
  of their own.
- **one bar in colour**: `highlight` with its name. The rest turn grey. Say in the title or note why that one.
- **bars side by side**: `series` splits each bar into two or three, such as this year and last. One row per bar and
  series. `highlight` picks the two in colour. More than three belong in a heatmap.
- **scatter**: both axes are numbers. `also` adds the name to the tooltip. `names` writes it beside each dot, for up to
  about eight. `size` makes the area follow a third measure.
- `references` draws a line at a target or limit and names it. On an axis of dates it marks a day: `at` is the date.
- Bars and dots can be pressed, lines can't. Two bars side by side are pressed as one name.
- A reader can turn any chart into a table, so don't add a grid with the same rows.

Bars that lie across are as tall as they need, whatever `size` says: about thirty is plenty. Where their names don't fit
on the left, they stand above the bars. Bars are not stacked.
