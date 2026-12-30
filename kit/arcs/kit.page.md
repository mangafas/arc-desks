# A page

A file `pages/<id>.json` in your world. Its name is its arc. Run `sync` once for a new file. An edit needs nothing.
Use a `pattern` and `bind` on the page or any tab to reuse an arrangement. See `kit.designs kitGuide`.

```json
{
  "title": "Beds",
  "note": "Counted by hand, 14 October",
  "tiles": [
    { "title": "Plants by bed and week", "component": "heatmap", "wide": true,
      "ask": { "arc": "garden", "key": "counts" },
      "options": { "row": "bed", "column": "week", "value": { "id": "plants", "label": "Plants", "kind": "number" } },
      "sets": { "bed": "bed", "week": "week" } },
    { "title": "Plants", "component": "grid", "wide": true,
      "ask": { "arc": "garden", "key": "plants", "args": { "bed": "$bed", "week": "$week" } },
      "options": { "columns": [{ "id": "name", "label": "Plant" }] } }
  ]
}
```

- **Tiles** go in order, two across, or one across when `wide`. On a narrow screen all are one across.
- **`ask`** is any arc and key you could ask yourself.
- **`sets`** is how one tile steers others. The left side is a name you choose. The right side is a column of the
  pressed row. Another tile uses it in `args` as `"$name"`.
- A tile that is steered says by what, beside its note: `Bed: North`. The name before it is the filter's label, else the name
  you chose in `sets`, so choose one a reader knows. Write the note so that it holds either way.
- **Before anything is pressed, `$name` is `null`.** Write the key so that null means everything. Pressing the same
  thing again goes back to null.
- **Without `sets`**, pressing a row whose `id` is an arc opens that arc.
- **`empty`** is said in place of an answer with nothing in it. Say what it means: "No bed needs water today",
  "No bed chosen". Without it a tile says something general, such as "Nothing to draw."
- **More than fits one view** can go in tabs on the same page, and a press can open one: `ask kit.tabs kitGuide`.
- **To steer without pressing a row**, there are `filters`, `scrubber`, `levers` and `settings`. They use `sets` too. On a page
  that has the whole window `settings` are a panel at the right: `ask kit.settings kitGuide`.
- **`size`** is best left out: a tile is as tall as what is in it. `short` 280, `tall` 380 and `high` 540 pixels are the
  height of what is drawn as one picture, such as lines or a treemap. A list, such as a grid or a queue, is as tall as all
  of its rows whatever `size` says.
- **No tile scrolls.** It shows all it has: what is too wide is drawn smaller until it fits, what is long makes the tile
  taller, and only the page scrolls. A chat alone has a window of its own.
- **`help`** on a tile, a grid's column, a figure or a fact is a tooltip on its name. For a short name that needs a sentence.
- **`live`** asks again when a run or a reply changes. Tiles that ask the arc `work` do so by themselves: `ask kit.work kitGuide`.
- Two tiles side by side do best when both are about as tall.

## From one page to another

A press can open another page with what was pressed already set there. The tile that is pressed names the page:

```json
{ "title": "Beds", "component": "grid", "wide": true, "ask": { "arc": "garden", "key": "beds" },
  "options": { "columns": [{ "id": "name", "label": "Bed" }] },
  "sets": { "bed": "id" }, "opensPage": "bed" }
```

The page it opens, `pages/bed.json`, says what it takes, and uses it as if one of its own tiles had set it:

```json
{ "title": "$bed", "takes": ["bed"], "tiles": [
  { "title": "Plants", "component": "grid", "wide": true, "empty": "No bed chosen",
    "ask": { "arc": "garden", "key": "plants", "args": { "bed": "$bed" } },
    "options": { "columns": [{ "id": "name", "label": "Plant" }] } }
] }
```

- **A key that answers with a page** is opened as `"opensPage": "<arc>/<key>"`, and `<arc>/<key>` works for a column's `opens` too.
- Only what the pressed tile `sets` goes along. Without `sets` a press only goes there, and
  the tile's title is a link there too. So a line chart or a text can lead somewhere.
- **`$bed` in a title** is the name of what is open: "North".
- A name that a tile on the other page sets too, such as a filter, needs no `takes`.
- `$bed` is `null` when a reader opens that page by itself. Have the key answer with something then, such as the first one.
- The address keeps what a page holds, also what was picked on it and the open tab. A reload, a step back or an address that
  someone was sent shows the same.
- `check` of the page with the press says if the other page is missing or can't take what is set. `check` of the other
  page tries it only with nothing set from outside.
- **A name anywhere can be a link.** In a grid, a column with `opens` makes each name in it one, whatever a press on the row does:
  `{ "id": "bedName", "label": "Bed", "opens": { "page": "bed", "sets": { "bed": "bedId" } } }`. So a thing has one page, and
  every table that names it leads there.
- If both would share filters or figures, use tabs on one page: they keep all that was picked.

## Its own arrangement

All of this is optional.

```json
{
  "title": "Beds",
  "full": true,
  "layout": { "columns": "280px 1fr", "rows": "auto 1fr", "areas": ["top top", "list detail"], "gap": 12 },
  "tiles": [{ "title": "Plants", "area": "list", "component": "grid" }]
}
```

- **`full`** gives the page the whole window: no trail or pins around it, and no title or note unless it has tabs. Its
  `title` still names it in lists. A title with `$bed` in it is shown.
- **`layout`** places the tiles. `areas` has one text per row and a name per column, and each tile names its `area`. A name
  repeated is one larger area, and a dot is an empty one. Sizes are as in CSS: `280px`, `1fr`, `auto`, `minmax(200px, 1fr)`.
- In a `full` page with a `layout`, a tile is as tall as its area. One that needs more makes its row taller, and the page
  scrolls, so give a long table the last row. `size` counts only in a row that is `auto`.
- **`bare`** on a tile leaves out its frame, title and note. It then doesn't say what steers it either.
- One `bare` tile in a `full` page is the whole window for one component: `ask kit.own kitGuide`.
- On a narrow screen a layout is left out, and its tiles go one under another.
- **`arrange`** lets a reader hide the cards of a `full` page, move them and widen them. A page with `settings` always has it.
  Their address keeps it, so a link shows the page as they left it. A page they arranged has no `layout` any more.

## What a reader sees around it

A `sidebar.json` lists the pages at the left, and the world opens on the first of them: `ask kit.sidebar kitGuide`. Without it
the world opens on its first page by name, and pages that are not `full` have a trail above them. Keys, sources and `Pin` are
for who works on a page: the small `{ }` in the corner shows and hides them.

`check` asks what each tile asks, once with nothing pressed and once with the first row pressed. It checks the answers
against the options. It can't see, so look at the page too, with your Roam running (`./roam start`):

```
./arc ask kit look '{"page": "beds"}'
./arc ask kit look '{"page": "beds", "narrow": true, "dark": true}'
./arc ask kit look '{"page": "beds", "press": [["Plants by bed and week", "North, Week 2"]]}'
```

It answers with the picture's file and any tile that failed, is empty or still loads. The picture is the window a reader
has, 1440 by 900 or a phone's, with all that is around the page, dark or light as this machine is set. `dark` as true or false
picks one. `below` says how much a reader has to scroll for. It also names a tile that is drawn at less than 70% to fit, which is hard
to read, or that scrolls inside itself.
`"tall": true` takes all of the page in one picture instead. `press` takes a tile's title and the first words of what to
press in it. Each picture is a new file.

A page asks again each time it opens, so every tile on it leaves a receipt.
