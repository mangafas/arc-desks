# network

What rests on what. Press something to say it changed: everything that rests on it is marked.

## Answers

- What rests on this, and what is affected if it changes?
- Where does this come from?

## Not for

- amounts moving between things
- more than about thirty things, or links that mean "similar" and have no direction

## Use it well

- The answer is one object: `{ "nodes": [...], "links": [...] }`. In a link, `to` rests on `from`.
- `kind` is a word under each name, such as Source or Result.
- Every end of a link has to be a node.
- Give it `wide: true`. It is as tall as it needs, up to `size`. Where there is no room from left to right, as on a phone, it is a list, and each
  thing says what it rests on.
- Pressing marks what is affected. It also sets the page's values if the tile has `sets`.
- Each node may start with `changed: true` to show the consequences of a change chosen elsewhere.
