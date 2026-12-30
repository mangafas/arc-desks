# cells

Every member of a whole as one equal cell, a line for each group.

## Answers

- Which members of each group are in which state, and how many is that of all?

## Not for

- parts that differ in size (treemap, stack)
- more than about a thousand members, or members nobody would open

## Use it well

- One row of the answer per member: `id`, `group`, `kind`, `state`, `label`. A `note` is said when it is pointed at.
- One more row per line with `head: true`: its `label` names the line, its `note` stands at the end of it.
- Those of one kind stand together, in the order of the rows. Keep that order the same from day to day.
- `states` are your own words, each with a `look`: `plain` filled, `hollow` outlined, `none` empty, `bad` red.
- To let a line and a cell both steer, set two names: `{ "bag": "group", "part": "part" }`, with `part` null in the head.
  The other lines fade.
