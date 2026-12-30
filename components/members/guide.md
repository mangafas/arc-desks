# members

Every member of every group end to end on one ruler, with the group's limit as a line across it.

## Answers

- What is it all made of, who is in each group, and which group is over its limit?

## Not for

- one number per group (limits, bar chart)
- a state per member rather than a size (cells)
- numbers below zero

## Use it well

- One row of the answer per member, with its group in a column. Totals are added up for you, so leave out rows for a total.
- **`limit`** is a column with the group's limit, the same in each of its rows, or null where there is none. A group past
  it says by how much.
- **`filled`** is a second measure inside the first, such as what is planted of the room a bed has. Name the `rest` too.
- **`mark`** is a column with a few words on what is odd about a member, or null. It is outlined, and says them when pointed at.
- Groups and members stand in the order of your answer. Largest first reads best.
- A narrow member has no name on it until it is pointed at. Past about fifteen in a group, most have none.
- Pressing a member steers with `sets`, or opens its page with `opensPage`. **`opens`** in the options makes each group's
  name a link: `{ "page": "bed", "sets": { "bed": "bed" } }`, from a name that page takes to a column of the row.
