# Data for a tile

From a conversation in Roam, write a script and have a person approve it: `ask kit.scripts kitGuide`. What follows is for
someone at work in the world's own folder.

A tile draws the answer of a key. In your world, a key is a folder and a line in `home.json`.

```
keys/counts/source.py      or source.sql
keys/counts/meaning.md     one line: what it answers, its units, its args
```

```json
{
  "backings": { "gardenFiles": { "location": "source" } },
  "keys": { "counts": { "type": "code", "backing": "gardenFiles" } },
  "populations": { "gardens": { "backing": "gardenArcs", "ids": "*.md", "keys": ["counts"] } }
}
```

- **A backing** is where data already lives, relative to your world. Don't copy data.
- **A population** makes arcs: one for each file `<arc>.md` in a folder backing. Each lists the keys given. One file is
  enough for one arc. What is in the file is up to you.
- **A key's name** is its own in the whole world. The kit has `kitGuide`, `choose`, `shape`, `example`, `page`,
  `check` and `look`: `sync` refuses those.
- **`code`**: Python 3, standard library only. The last function in the file is called with the args it names, plus
  `arc` if it takes one. It runs in the backing's folder. Give every arg a default of `None`.
- **`sqlite`**: one query. It sees only the rows that belong to the arc it is asked of, by the backing's `scope`.
  Every `:arg` must be given.
- **`markdown`, `graph` and `agent`** are the other types: a text, what is linked to it, a question for a model.

**Use every type that shows something new.** Five keys that each show an arc from a different side are worth more than five
of the same kind. Leave one out when it would only repeat another. What people ask about by name is an arc, not an arg.

A `code` key can ask others and put their answers together: `ask(arc, "limits", {"more": 50})`. It is already there, with
nothing to import, and raises when refused. It can't ask `agent` keys. Its receipt's `asked` lists what it rests on.

A `code` key runs with all the permissions of this machine: worlds are kept apart by habit, not by a lock. Read only what
your backing names, and write nothing.

Run `sync` after changing `home.json` or adding a file. A changed `source.py` is used at the next ask.

**Answer in the component's shape**, usually a list of flat objects with the same columns in each. Give each row an `id`
of its own that stays the same between asks, as a pressed row is found by it. Missing is `null`, never 0 or "". Dates are
`2026-10-14`, times `2026-10-14T16:50`. A time of day alone, `16:50`, is text. Leave numbers as numbers: units and digits belong in the page's options.

Do the adding up in the key, not in a component. Answer with what will be drawn: a hundred rows for a chart, not ten
thousand.
