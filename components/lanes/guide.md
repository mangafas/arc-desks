# lanes

Pieces of time on lines of their own, side by side.

## Answers

- What was going on when, and what overlapped?

## Not for

- things with a date and no length (timeline)
- steps inside of steps (trace)

## Use it well

- One row of the answer per piece: `id`, `lane`, `title`, `start`, `end`. Lanes stand in the order they first appear.
- Times are written like `2026-10-14T16:50`, all in one time zone. They are drawn as written.
- `state` is optional.
- The words are yours. `states` lists each one in order, with a `look`: `plain` filled, `hollow` outlined, `bad` red,
  `none` as good as absent. A word that isn't listed is a mistake, and `check` says so.
- Something with no length, such as what never began, gets the same `start` and `end`.
- Up to about ten lanes. Give it `wide: true`. A reader drags along it and looks closer with the buttons.
