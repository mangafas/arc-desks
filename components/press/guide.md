# press

A button that asks a key when it is pressed, and says what came of it.

## Answers

- How do I keep this, add it, or take it away?

## Not for

- showing something (any other tile asks by itself)
- work for an agent (send)
- a decision about each of many things (queue)

## Use it well

- `ask` is what is asked **on the press**, with `"$name"` in its `args` for what the page holds. Nothing is asked before.
- Write the key so that a second press does no harm, and have it refuse in words what can't be done: a reader sees them.
- The answer is one object. `said` is told beside the button: `{ "said": "Added to Roses", "id": "r4" }`.
- `sets` takes a column of the answer. Have a key that lists things use that name in its `args`, and it asks again. A column the answer has not empties what is held: a box for a title, for the next one.
- With `opensPage` and `after`, a link to what was made stands there once it is done.
- `risky` is for what takes something away: the reader is asked first. Say what will be gone in `warns`: "Its three
  notes go with it."
- Who only reads on this board can't press it. `check` does not press it either.
