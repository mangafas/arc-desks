# Master and detail

## Answers

- How can I search a list and see the facts about one row without leaving it?

## Not for

- Comparing many rows at once

## Use it well

Bind `list` to a grid with a stable id and `detail` to a record that takes `id: "$item"`. Keep the grid narrow
or give each tile `wide: true`. Use the same selection name elsewhere to keep the selected row across tabs.
