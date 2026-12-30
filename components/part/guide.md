# part

A page inside of a page: the answer says which tiles stand here, so they can change with what a reader picked.

## Answers

- What belongs to the thing I chose, when each kind of thing needs other tiles?

## Not for

- tiles that are always the same (put them on the page itself)
- a page of its own (`opensPage`)

## Use it well

- The answer is a page as any other, `{ "title", "tiles" }`, with a `layout` if you like. In shared mode it has no tabs. `ask kit.page kitGuide`.
- **It shares what the page holds.** Its tiles can use `"$bed"` that a tile outside has set, and the other way round.
- What only one kind of thing uses needs a name of its own, such as `rose_height`. A name used for two things keeps the first one's value.
- While it asks again, what was there stays, so a setting inside it can steer it.
- Give it `"bare": true` and `"wide": true`: its tiles have frames of their own.
- `check` looks at the page around it. Ask the key itself, and look at the picture, for what is inside.

## Inspect a page

With `options.inspect` on, a part can also take a page with tabs. It has its own selections. Configuration lets a reader
inspect a tile's source, interactions and schema, try its options, edit inline rows, reset them and copy the resulting page JSON.
Switches and fixed choices come from the component's options schema. Changes last until this example is closed or
replaced. The preview receives no permission to send work or keep replies. Its tiles still read their normal answers.
