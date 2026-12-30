# bridge

From one total to the next, a step for each thing that moved it.

## Answers

- Why is the total not what it was?

## Not for

- a total over many dates (line chart)
- changes that don't add up to a total (bar chart)

## Use it well

- One row of the answer per step, in order: the first total, the changes, the last total. Totals have `"total": true`.
- The changes must come to the last total: `check` adds them up. Show what is left over as a step of its own.
- Three to seven steps, with short names. Put the small ones together as "Other".
- Make it `wide` with more than five.
- The axis may start above zero so that the steps can be seen. A total is then cut near its foot.
