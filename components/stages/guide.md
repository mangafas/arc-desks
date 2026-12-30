# stages

Cards under the stage each has reached.

## Answers

- How far is each one, and where do they pile up?

## Not for

- the steps of one thing (steps)
- more than about forty cards (grid grouped by stage)

## Use it well

- One row of the answer per card: `id`, `stage`, `title`, perhaps `note`, `value`, `from`.
- `stages` lists every stage in order, the empty ones too. The names are yours.
- `blocked` says in a few words why one can't go on. Leave it out for the rest.
- Cards stay put by default. With `movable: true`, a reader can try moves by drag or arrow key. Blocked cards can only go back. Say that moves are temporary and do not change the underlying answer.
- Give it `wide: true` with more than three stages.
