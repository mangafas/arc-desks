# The sidebar and the areas

`sidebar.json` in your world's folder says which pages the desk has and how people reach them. It has one of two forms:

| Form | Where the pages stand | For |
| --- | --- | --- |
| `areas` | two levels: a few areas in a bar above, and the open one's pages at the left | a desk with several kinds of work |
| `groups` | one list at the left of every page | a small desk with one kind of work |

Without the file, the world opens on its first page by name and a trail stands above. One page with tabs suits one kind of
work seen in several ways: there all that was picked holds for every tab (`ask kit.tabs kitGuide`).

## Areas

```json
{
  "title": "Garden",
  "search": { "arc": "garden", "key": "names" },
  "foot": { "arc": "garden", "key": "dataState" },
  "intro": "intro.html",
  "areas": [
    { "title": "Home", "warm": true, "items": [{ "page": "start", "title": "Home" }] },
    { "title": "Beds", "groups": [
      { "items": [{ "page": "beds", "title": "Overview", "icon": "overview", "under": ["bed"] }] },
      { "title": "Growing", "items": [
        { "page": "plants", "title": "Plants", "icon": "layers", "under": ["plant"],
          "lists": { "arc": "garden", "key": "allPlants" } },
        { "page": "harvest", "title": "Harvest", "icon": "bars" }
      ] }
    ] },
    { "title": "Work", "open": { "arc": "garden", "key": "waiting" }, "items": [
      { "page": "requests", "title": "Requests", "icon": "inbox", "count": { "arc": "garden", "key": "waiting" } },
      { "page": "kit/world", "title": "Arc", "icon": "arcs" }
    ] }
  ]
}
```

- **An area** answers one question people come with, in a word they use: how are our beds, how is that worked out, what did
  someone ask of us. At most six. It has `items`, or `groups` of them with small headings. With one page and nothing to list
  it has no sidebar, which suits a home page and little else.
- **The desk opens on the first item of the first area.** An area opens where the reader left it, and pressed once more at
  its first page.
- **`warm`** on an area or an item: green and cream, for the pages in front of the work, such as a home page. Every other
  page is a grey and blue sheet. The desk is always light.
- **`open`** answers with how many are open in the area. Above zero there is an orange dot beside its name. Say the number
  itself with `count` on the page.
- **`lists`** on an item answers with the things under it, in the same rows as `search`. Its name folds open to show them.
- **`icon`** is one of: arcs, bars, board, building, calendar, chat, data, desk, edit, eye, flow, folder, formula,
  gauge, globe, history, home, inbox, kit, layers, list, lock, map, money, overview, page, people, pie, scales, shield,
  sources, tag, trend, warning.
- **`foot`** stands at the foot of the sidebar: what the data is and of when. Words, or a key that answers with them.
- **`intro`** is one `.html` file beside `sidebar.json`, with all it needs inside it. It fills the window the first time a
  person opens the desk by its own address, and after that behind the small word "intro" on the first page. An address of a
  page always opens that page. The file says that it is over with `parent.postMessage("enter", "*")`; "skip" and Escape do
  the same. It runs closed off: no address, no storage, nothing of the desk.
- A page that is about one thing has its name in the title: `"title": "$plant"`. Such a page gets a pin beside its name, and
  is listed under Recent and Pinned in the sidebar. List it in `under`, so that its area stays marked.
- Every page fills the window and has its own title at the top, so no tile needs to say it again.

The frame brings the rest by itself: the desk's name with the other desks behind it, Search (⌘K) over pages and things, with
"Ask agent" for a question, Open agent (⌘J) beside any page, which is told what is open, the sidebar's width (⌘B shuts it),
and a menu on a phone. Put none of these on a page.

## Groups

```json
{
  "title": "Garden",
  "light": true,
  "search": { "arc": "garden", "key": "names" },
  "groups": [
    { "items": [
      { "page": "today", "title": "Today" },
      { "page": "beds", "title": "Beds", "under": ["bed", "plant"] }
    ] },
    { "title": "Work", "items": [
      { "page": "requests", "title": "Requests", "count": { "arc": "garden", "key": "waiting" } },
      { "page": "kit/world", "title": "Arc" }
    ] }
  ]
}
```

- The first item is where the world opens. Five to eight items; more go under a page, or in its tabs.
- **`light: true`** keeps the desk light on every computer. Without it the desk is dark where the computer is.
- Under the pages stands Share, by itself: who is on this desk, their roles, and links that invite. Only who may share sees it.

## Both

- **`page`** is a page's name, or `<arc>/<key>` for an answer that is a page. `kit/world` is the directory of every arc
  in this world: what each is, what it can be asked, and what it answers. No page of yours can be called `home`.
- **`under`** names the pages that are opened from that one, such as the page of one bed. Its name stays marked on them.
- **`search`** asks a key with `{ "words": "..." }`, and with `null` before anything is typed, so answer that too: the few
  most used of each kind. Each row it answers is
  `{ "id": "north", "name": "North", "kind": "Beds", "note": "46 of 50", "page": "bed", "sets": { "bed": "north" } }`.
  Rows of one `kind` stand together. `note` and `sets` may be left out. Enter opens the first.
- **`count`** on an item is an ask that answers with a number, such as how many wait there. It is asked again when a run or
  a reply changes, and when another page opens.
- Titles are a word or two that people already use.
- `./arc ask kit sidebar` says what is wrong with the file. An edit shows after a reload.
