# send

A box that sends work to Arc: one question that is answered once, or a conversation that stays.

## Answers

- How do I give this to Arc, or start something of my own?

## Not for

- writing back to whoever asked (reply)
- steering the page with words (words)

## Use it well

- `ask` or `data` is what stands in the box: `{ "title", "text", "kind" }`, or `null` for an empty one. Have a key fill it with
  the request that is chosen, so that sending takes one press. A person can change it first.
- `about` is the id of what it is about, often `"$request"`. The run keeps it, so other tiles can list the runs of one request.
- `sets` can take the new run's `id` or `session`: `{ "run": "id" }` opens it in the `chat` beside it.
- `kinds` leaves only one: `["once"]` for an inbox, `["lasting"]` for a page of group conversations. With both, a person picks.
- `arc` and `key` name an agent key of yours for one-off runs. Without them the kit's own answers.
- How it goes on from there: `ask kit.work kitGuide`.
