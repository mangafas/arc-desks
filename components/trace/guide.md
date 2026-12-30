# trace

One thing from start to end, step inside step, each where it fell in time.

## Answers

- What took the time, and where did it go wrong?

## Not for

- many things side by side (lanes)
- steps with no measured time (steps)

## Use it well

- One row of the answer per step, each right under the one it is inside of: `id`, `parent`, `title`, `kind`, `from`, `to`.
  `from` and `to` are seconds from the start.
- `note`, `input` and `output` are read beside it when a step is pressed. Keep them to what a reader needs.
- `state` is optional.
- The words are yours. `states` lists each one in order, with a `look`: `plain` filled, `hollow` outlined, `bad` red,
  `none` as good as absent. A word that isn't listed is a mistake, and `check` says so.
- It opens on the first step that is `bad`.
- Give it `wide: true`. It steers no other tile.
