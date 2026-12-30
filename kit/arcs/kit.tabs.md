# A page with tabs

One page can hold a whole desk. A reader opens one thing, the tabs switch what is under them, and what they picked stays
picked. In place of one list of tiles, the page has `tabs`, and each has tiles of its own:

```json
{
  "title": "Garden",
  "note": "Counted by hand, 14 October",
  "full": true,
  "tiles": [
    { "title": "Show", "component": "filters", "bare": true, "ask": { "arc": "garden", "key": "plants" },
      "options": { "filters": [{ "id": "bed", "label": "Bed" }] }, "sets": { "bed": "bed" } },
    { "title": "The garden", "component": "figures", "bare": true,
      "ask": { "arc": "garden", "key": "totals", "args": { "bed": "$bed" } } }
  ],
  "tabs": [
    { "id": "plants", "title": "Plants", "tiles": [
      { "title": "Every plant", "component": "grid", "wide": true,
        "ask": { "arc": "garden", "key": "plants", "args": { "bed": "$bed" } },
        "options": { "columns": [{ "id": "name", "label": "Plant" }] },
        "sets": { "plant": "id" }, "opens": "one" }
    ] },
    { "id": "one", "title": "One plant", "tiles": [
      { "title": "Height", "component": "chart", "wide": true,
        "ask": { "arc": "garden", "key": "heights", "args": { "plant": "$plant" } },
        "options": { "mark": "line", "x": { "id": "date", "label": "Day", "scale": "date" },
          "y": { "id": "height", "label": "Height", "unit": "cm" } } }
    ] }
  ]
}
```

- **`tabs`**: each has an `id`, a `title` of a word or two, its `tiles`, and a `layout` of its own if it needs one. The
  first is open when the page opens.
- **`note`** says how much is in a tab, in a few words: `"26 types of data"`. Better an ask that answers with them, so that they
  stay true: `{ "arc": "garden", "key": "tabNote", "args": { "of": "plants" } }`. With a note on any, the tabs are wide,
  equal and numbered. That is for two to four parts of one thing in their order, such as `kit.template.data`.
- **The page's own `tiles` stay above whichever tab is open.** Leave them out, or keep there what holds for all of it,
  such as filters and the few numbers a reader always wants. `bare` ones read as a strip. They take room from every tab.
- **`sets` works across tabs.** What is set in one steers tiles in all of them, and in what stays.
- **`opens`** on a tile takes the reader to a tab when they press something. With `sets`, that tab already shows what
  was pressed. Without `sets`, it only goes there.
- **A list marks the row the page holds**, also when it was picked in another tab.
- Before anything is pressed `$plant` is `null`, also when a reader opens that tab by hand. Have the key answer with
  something then: the first one, or all.
- A tab asks its questions when it is first opened, and again only if what steers it has changed. So many tabs cost
  nothing until they are used.
- **`full`** gives the page the whole window. What is above the tabs then stays while the open tab scrolls, or fills the
  window if the tab has a `layout`.
- The browser's address keeps the open tab and what is picked, so a reload shows the same.

`check` asks the tiles of every tab, and says which tab each is in. To see one, name it by its title:

```
./arc ask kit look '{"page": "garden", "tab": "One plant"}'
./arc ask kit look '{"page": "garden", "press": [["Every plant", "Fern"]]}'
```
