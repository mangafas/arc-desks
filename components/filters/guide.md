# filters

A choice for each column, for the tiles that use it.

## Answers

- Can I see only one of these, by several columns?

## Not for

- a choice that has its own picture: press the bar or the row instead
- numbers to try out (levers)

## Use it well

- `filters` names the columns to choose by. The choices are what is in them, so the answer can be any list that has those
  columns: often the same key as the tile it narrows, without its args.
- Each column goes in `sets`: `{ "bed": "bed", "kind": "kind" }`. Other tiles use `"$bed"` in their `args`.
- **All is `null`**, as before anything is pressed.
- A tile that is steered by one says `Label: value`, with the filter's `label`.
- Put it first on the page, with `wide: true`. Tiles that don't use the values stay as they are, so say what it narrows.
