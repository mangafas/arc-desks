# flow

How an amount splits and joins on its way. Pointing at a part follows it both ways.

## Answers

- Where does it come from, and where does it go?

## Not for

- what depends on what, with no amount (network)
- anything that comes back to where it was

## Use it well

- One row of the answer per band: `{ "from": "Rain", "to": "Tank", "value": 60 }`, each pair once. All in one unit.
- What arrives somewhere can leave it again: use the same name as `to` and then as `from`.
- If less leaves than arrives, the gap is seen but not named. Add a band for it, such as "Lost".
- `stages` gives a heading to each column. There have to be as many as there are columns.
- Up to about eight names in a column. Put the small ones together.
- Give it `wide: true`. With `sets`, a press sets the pressed name: `{ "place": "name" }`.
