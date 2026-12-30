# Patterns and templates

Open **The kit** beside **Arcs** on the board, or go to `/-/kit/catalogue?app=arc.roam.world`.
On a full page, open **Developer controls** to find it. Search by name or question. Pick an entry to
see it with its guide and schema. In **Configuration**, pick a tile and inspect its source and interactions.
Use the menus for switches and fixed choices, or edit the options or inline rows as JSON. Press **Preview** to try
the change, **Reset** to restore the selected field, or expand **Page JSON** to copy the result. These changes stay in the preview. The title opens the original page.

```sh
./arc ask kit choose '{"kind":"pattern","query":"claim"}'
./arc ask kit.pattern.evidence kitGuide
./arc ask kit.pattern.evidence example '{"definition":true}'
./arc ask kit choose '{"kind":"template"}'
./arc ask kit.template.garden example
```

## A pattern

A pattern is an arrangement of tiles with a name for each place. Each place is called a slot.
`example` gives a working page. With `definition: true` it gives the named slots and their original tiles.
`bind` replaces just the tile fields you supply in each slot. It replaces whole fields, including `ask`,
`options` and `sets`. Giving `ask` removes the old `data`, and vice versa.

- `kit.pattern.detail` pairs a searchable list with facts about the selected item.
- `kit.pattern.review` puts figures over a queue and the facts needed to answer it.
- `kit.pattern.evidence` shows claims next to a reader that marks the supporting passages.

Use the pattern on a page or tab. This page keeps the original selection wiring and uses its own keys.

```json
{
  "title": "Routes",
  "pattern": "kit.pattern.detail",
  "bind": {
    "list": {
      "title": "Ferries",
      "ask": {"arc": "harbour", "key": "boats"},
      "options": {"columns": [{"id": "name", "label": "Boat"}]}
    },
    "detail": {"title": "Sailings", "ask": {"arc": "harbour", "key": "sailings", "args": {"id": "$item"}}}
  }
}
```

Here `boats` answers with rows containing `id` and `name`. `sailings` returns record fields, including when
`id` is null. Use `kit.record shape` for those fields. Other tiles in `tiles` follow the pattern.
Selections with the same name are shared across tabs. To separate two selections change both `sets` and the
matching `$name` in the dependent ask.

## A template

A template is a starting page, usually with tabs. It can mix patterns and individual tiles. Keep the references
to follow changes to the patterns, or save the expanded page to change each tile independently.

```sh
./arc ask kit.template.garden example '{"definition":true}'
./arc ask kit compose '{"page":{"title":"Daily review","pattern":"kit.pattern.review"}}'
./arc ask kit check '{"page":"kit.template.garden/example"}'
```

`compose` only expands the definition. It does not ask the tiles. A world's `pages/*.json` files use the same
operation automatically. For a new file run `./arc sync` and `./arc ask <page> check`. For a picture use
`./arc ask kit look '{"page":"<page>"}'` with Roam running. Replace the illustrated data asks with your own
before using the desk for real work. The template's `shape` is the schema of the expanded page.
