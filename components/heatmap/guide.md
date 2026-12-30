# heatmap

Two sets of names against each other, with a shade and the number in every cell.

## Answers

- Where, between two sets of names, is it high or low?
- When does it happen, by day and hour, or by week and place?

## Not for

- one set of names (bar chart)
- a smooth change over many dates (line chart)

## Use it well

- One row of the answer per cell, not one per line: `{ "id": "north|1", "bed": "north", "week": "1", "plants": 4 }`.
- A pair with no row stays blank. A zero is drawn as 0. They mean different things, so choose.
- Give `order` when names have one, such as weekdays. Names are text: answer "08", not 8.
- When one or two cells stand far above the rest, the shades follow the rest and the line under it says so. You need do
  nothing.
- `diverging: true` only when zero is the middle, as in a change or a gap to target.
- It is the best tile to steer others from: `sets` can take both the row and the column.
- It always fits its tile. Where there is little room the columns' names stand on their side, then the numbers go and show on
  pointing at a cell, and the rest is zoomed out. With more than about ten columns give it `wide: true` to keep the numbers.
