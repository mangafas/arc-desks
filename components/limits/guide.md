# limits

How much of each limit is used. What is over, or close, says so.

## Answers

- What is over its limit, or about to be?

## Not for

- one limit for everything (bar chart with `references`)
- a target that is good to pass: over is red here

## Use it well

- One row of the answer per limit: `{ "id": "north", "label": "North bed", "value": 44, "limit": 50 }`.
- `before` in a row marks what the value was, where it has changed. It answers "what moved it over?".
- Put the fullest first.
- `near` is the share from which it says "Close": 0.9 if left out. A row may have its own `near`,
  which wins.
- `value` in the options is how the numbers read, such as `{ "unit": "litres" }`. Say the unit in the title or note too.
