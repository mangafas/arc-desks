# Desk builder

## Answers

- How do I create a desk, change its pages and restore an earlier revision?

## Not for

- Installing new keys or changing the shared components

## Use it well

Open **Desk builder** on the board or `/-/kit.builder/example?app=arc.roam.world`. On a full page use Developer controls.
Choose a world desk for everyone on the board, or **Private · invite people** for a desk with its own Roam session.
A world desk needs Pin to save or present. On a private desk use **Share** to manage membership.
Viewer reads, Participant can also talk and present, Editor can save and restore, and Admin can share.

1. Ask `kit desks` for the current desks and available designs. Read one with `{"id":"rounds"}`. Keep its revision.
2. Start with a draft such as `{"id":"rounds","name":"Morning rounds","base":0,"template":"kit.template.garden"}`.
   Use a short lowercase id starting with a letter. Omit the template for an empty desk.
3. Ask `kit desks` with `{"draft": ...}` to preview. This expands the template and returns its pages and problems.
   For edits, supply `{id,base,name,pages}` with the current revision as base. Work with the returned pages in your script.
   Pages, tabs and tiles are ordered lists. Insert, remove or move entries. Keep layouts and area names together.
   Use `kit compose` for patterns and `kit.<component> example` for new tiles.
4. Replace inline data or illustrated asks with `ask: {arc,key,args}` on each tile. Remove data when adding an ask.
   Find keys with `home find`, inspect their answers and configure options using `kit.<component> shape`.
   See `kit.page kitGuide` for selections. Keep a clear note wherever invented data remains.
5. Check problems before saving. Checks ask the live data keys initially and with the first selection. Buttons are skipped.
   Save by asking `kit saveDesk` with the draft itself. Use the exact pages you reviewed, without the problems field.
   If someone saved first, read the desk again and reconcile the edits. Reopen at `/-/kit.builder/example/desk%3Drounds?app=arc.roam.world`.
6. Ask `kit desks` with `{id,revision}` to read an older revision. Add `page: 0` to read just the first page.
   Preview or save `{id,base,restore: 1}` to copy revision 1 into a new revision. History keeps definitions, not frozen answers.

## Working in a desk session

The agent stands beside the desk. **Open agent** and **Close agent** open and close it, and the line between them can
be dragged. Here it is this desk’s own session. Its asks carry `room` and use this desk automatically.
**Share view**, under **⋯**, records what you picked. Other people can follow with **Go to view**.
Use `@pi` or a person's name in the conversation. Type `@receipt` or search by key to mention an answer.

- Ask `kit desks` for the desk id, then `kit focus {id}` for its revision, presenter, note and selections.
  If focus is null, no view has been shared for that revision. Read the desk definition for the available pages.
- Use the zero-based page, tab id and `held` selections to resolve the tile's asks. Replace each `$name`
  argument with the corresponding held value. `called` holds optional display names.
- Ask `kit present {id,revision,page,tab?,held?,called?,note?,receipt?}` with the view and its supporting
  receipt. Use selection names from the page. Omit tab for the first tab. Use a short note.
  `kit receipts {query?}` lists recent answers in the same scope.
- For an edit, ask `kit desks {draft}`. Check that problems is empty and present the preview receipt.
  On an empty desk use page 0. An editor opens **View evidence**, then **Review proposed changes** and saves.
  Desk agents cannot publish revisions directly. Keep desk data in this conversation.

## World conversations

Beside a world desk, and beside the list of desks, are the board’s shared conversations about it. Everyone on the board
can read and join them. The first message ends with the desk’s id, its revision, and the page, tab and selections open then.
Later messages say nothing of what is open since. When a new revision is saved, the desk offers to show it.

## Reuse across desks

Ask `kit library` for the published items in this world. Each has an item name, kind, version and publisher.
These are deliberate releases. Desk membership and conversation access stay with Roam.

- Start from a release with `{"id":"monitor","name":"Monitor","base":0,"template":{"item":"weekly-distance","version":2}}`.
- Ask `kit library {"item":"weekly-distance","version":2}` for editable pages. Append them to a draft,
  insert a published tile into a section, or use just its ask with another component. Keep its arguments.
  Only `input.*` fields vary. A standalone tile starts with null inputs. Connect them to `$name` selections.
  A pattern retains its page controls and tabs. Use `kit shared` with the resolved arguments to read a live result.
- Ask `kit library {pages}` with the desk’s pages for dependencies and available versions. A null latest
  means unavailable. Ask `kit library {item,version,pages}` for an upgrade draft. It replaces unchanged
  pages and updates matching sources on edited pages. Import extra pages separately. Check the result with
  `kit desks {draft}` before saving or presenting. Version pins hold the bindings. Installed code and data stay live.
- In **World library**, under **⋯**, a person with Pin on a world desk or Admin on a private desk can publish the
  selected saved material to **everyone in this world**. Review arguments, options and text. Never put
  secrets in a design. Live sources must be direct world data keys or template illustrations. Reconnect
  imported bindings before republishing. Keep each live tile title unique in its section.
- The publishing ask is `kit publishDesk {id,revision,item,base,page?,tile?,inline?}`. Use a lowercase item
  name, the current desk revision and the last published version as base (0 for a new name).
  Omit page for a template. Page and tile are zero-based. Count the page’s tiles first, then each tab in order.
  Inline data requires explicit inclusion with `inline:true`. The release version is the desk revision.
  Only the original desk can update the item. `{id,item,base,withdraw:true}` permanently retires the name
  and blocks future calls and imports across all versions. Copies and historical receipts remain.
