# tubes

Where data comes from and where it goes, as a tube map: a coloured line for each source, a stop for each type of data.

## Answers

- Which source does each type of data come from, and what is made from it?
- What is affected if this source stops?
- What arrived on which day?

## Not for

- amounts moving between things (flow)
- fewer than two sources, or more than about forty types of data
- the only place where trouble shows: a map is a picture, so say it in a list too

## Use it well

- The answer is one object: `{ "sources": [...], "stops": [...], "links": [...] }`. In a link, `to` is made from `from`.
  Every stop has at least one, and nothing is made from itself.
- A stop that one source alone fills stands on that source's line. One made from several stands where they meet, and from
  there on the line is dark.
- **Four sources have a colour**, in the order you give them. The rest are grey, so put the ones people ask about first.
- `rows` is the count under a name. `trouble` rings the stop in orange and says why: "Late 2 days", "1 open".
- Pressing a line leaves only what depends on it. Pressing a stop leaves what it comes from and what is made from it.
  With `sets` or `opens` a press on a stop also does that, as with any row.
- `arrivals` adds a strip of days under the map: `{ "date", "source", "stop", "rows" }`, one per day, source and stop. A
  day that is pressed puts that day's rows on the map. **Play days** runs through them, and nothing plays by itself.
- Give it `wide: true` and put it last on a page. It is as tall as it needs. Where there is no room, as on a phone, it is a
  list that says in words what each is made from.
