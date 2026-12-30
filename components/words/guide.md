# words

A box for words of a reader's own, for the tiles that look for them.

## Answers

- Where is this spoken of?

## Not for

- a choice between a few known values (filters)
- finding a row in one table: a grid with `toolbar` has a search of its own

## Use it well

- `sets` takes one name: `{ "words": "words" }`. Other tiles use `"$words"` in their `args`.
- The answer is a list of examples to press, in that column. An empty list is fine.
- **An empty box is `null`.** Have the key say then what it looks through.
- It asks once the reader has stopped typing, or on Enter. Every ask leaves a receipt with the words in it.
