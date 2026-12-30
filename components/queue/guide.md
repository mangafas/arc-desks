# queue

Things that wait for a person, one at a time. J and K move, a letter answers, U takes the last answer back.

## Answers

- What needs me now, and in what order?

## Not for

- a log, or things nobody has to act on (grid)
- more than about thirty things: raise the bar for what gets in

## Use it well

- The order of the answer is the order on screen. Put the most pressing first and set `urgent` only on those.
- `title` says what is wrong, with the name of the thing in it. `note` has the numbers that settle it.
- `answers` replaces the default Done, Later and Give to an agent. Two to four, each with its own letter.
- Nothing looks pressed until a reader presses it. The first thing only shows its answers. Answering what is pressed lets
  go of it, so the tiles it steers show everything again.
- Any other column can be there too, for `sets` to use.

- **`keeps: true` saves each answer** as a reply about the row's `id`, with who gave it. What has an answer, by anyone, is left
  out the next time the page opens, and U takes the reader's own back. `work workReplies` lists them: `ask kit.work kitGuide`.
- Without `keeps` an answer lives on the screen until the page is closed. Say so in the tile's `note`.
