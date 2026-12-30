# chat

One run: a question and its answer, or a conversation to read and take part in.

## Answers

- What did Arc answer, and is it still at work?
- What was said, and how do I join in?

## Not for

- the list of runs (grid on `work workRuns`)
- the steps a run took (trace on `work workAsks`)

## Use it well

- `"ask": { "arc": "work", "key": "workRuns", "args": { "run": "$run" } }`. It shows the first run of the answer: the chosen
  one, or the newest when none is chosen. So it is never empty before someone presses.
- For group conversations alone, add `"kind": "lasting"` to the args, and a `send` with `"kinds": ["lasting"]` to start one.
- A conversation is Roam's own chat screen, whole: who is here, sharing, subagents, files and other side tabs. Give it most
  of the page, full height and at least 700px wide, with the lists in a narrow column beside it.
- It follows the run by itself. A run at work can be stopped.
