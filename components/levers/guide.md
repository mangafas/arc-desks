# levers

Numbers to push, for what follows from them.

## Answers

- What if this were more, or less?

## Not for

- choosing which rows to see (filters)
- a name, a date or a yes and no among the numbers (settings)
- settings that nobody should try out

## Use it well

- One row of the answer per lever: `id`, `label`, `min`, `max`, `step`, `start`, and its `unit` and `digits`.
- `sets` takes a lever's `id`: `{ "rain": "rain" }`. A key somewhere on the page works out what follows.
- **A lever nobody touched is `null`.** Let the key use the same number as `start` then.
- `presets` are settings to jump to: `{ "label": "Dry", "values": { "rain": 0 } }`. What one leaves out goes back to its start.
- The other tiles are asked once the reader has stopped.
- Say in the `note` that it is a calculation, and nothing is kept.
