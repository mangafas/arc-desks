# Requests, runs and conversations

A page can send work to Arc, follow it, talk with it and keep what people decided. Everyone on the board sees the same.

| What | How |
|---|---|
| Send something off | `kit.send` |
| See what was sent and how it stands | a `grid` on `work workRuns` |
| Read one run, or take part in a conversation | `kit.chat` on `work workRuns` with `{"run": "$run"}` |
| See what a run asked to get there | a `trace` on `work workAsks` with `{"run": "$run"}` |
| Write a reply that is kept | `kit.reply` on `work workReplies` |
| Decide one by one, and keep it | `kit.queue` with `keeps` |

**A run is one of two kinds.**

- **`once`**: one question. An agent works it out from this world's arcs and answers once. For what comes in and is done
  when it is answered. By default it asks `work workAnswer`, which is written for any world. For work of your own, write
  an agent key and name it in the `send` tile's `arc` and `key`: it gets `{args.text}` and `{args.about}`.
- **`lasting`**: a conversation that stays. Several people can write in it. With more than one person there, they talk
  to each other, and `@Pi` asks the agent. For what goes on over days, or that a group works out together. The agent there
  can send `once` runs of its own in the background, and is told how they ended. Those stand among the runs too.

## What the arc `work` answers

- `workRuns {run, about, kind, state}`: the newest first. Columns `id`, `kind` (once, lasting), `state` (waiting, running,
  idle, done, failed, stopped), `title`, `text`, `about`, `by`, `answer`, `error`, `at`, `ended`, `sentFrom`, `receipt`, `session`.
  An arg that is null means every one. A `run` that isn't about `about` is left aside, so that a request chosen since counts.
- `workAsks {run}`: every ask of one run, in the shape of a `trace`. Without a run, those of the newest.
- `workReplies {about}`: `id`, `about`, `answer`, `text`, `by`, `at`.

A tile that asks `work` asks again by itself when something changes. For another key that reads these, such as one of yours
that joins your requests with their runs, set `"live": true` on the tile. Such a key asks them in turn: `ask("work", "workRuns", {})`.

## A page of requests and runs

`about` ties it together: the id of a request, from your own data.

```json
{
  "title": "Requests", "full": true,
  "layout": { "columns": "minmax(260px, 1fr) minmax(260px, 1fr) 2fr", "rows": "1fr auto", "areas": ["inbox runs run", "inbox send run"] },
  "tiles": [
    { "title": "Requests", "area": "inbox", "component": "grid", "ask": { "arc": "garden", "key": "requests" },
      "options": { "columns": [{ "id": "title", "label": "Request" }, { "id": "from", "label": "From" }] },
      "sets": { "request": "id" } },
    { "title": "Runs", "area": "runs", "component": "grid", "empty": "No runs yet",
      "ask": { "arc": "work", "key": "workRuns", "args": { "about": "$request" } },
      "options": { "columns": [{ "id": "title", "label": "Run" }, { "id": "state", "label": "State", "kind": "tag" }, { "id": "by", "label": "By" }] },
      "sets": { "run": "id" } },
    { "title": "Send to Arc", "area": "send", "component": "send", "about": "$request",
      "ask": { "arc": "garden", "key": "draft", "args": { "request": "$request" } }, "sets": { "run": "id" } },
    { "title": "Run", "area": "run", "component": "chat",
      "ask": { "arc": "work", "key": "workRuns", "args": { "run": "$run", "about": "$request" } } }
  ]
}
```

`draft` is a key of yours: the request's text as `{ "title", "text" }`, or `null` when none is chosen. Then a person can
write their own.

## Before you rely on it

- Runs and replies are kept in `data/work.sqlite3`. A one-off run also ends in a receipt.
- Sending, stopping and replying need the role Participant. Who only reads is told so.
- Four one-off runs work at once, and the rest wait. Closing Roam stops those that are at work.
- A one-off run starts a model with this computer's sign-in. A conversation starts
  with the model shown beside Send, which is where a person signs in to one if there is none.
- A reply is kept here and goes to nobody. Don't call it sent.
