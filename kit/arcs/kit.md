# The kit

A page is a small JSON file that says which answer goes into which component; Roam draws it. The components here need no
UI code. Start with a template or pattern from `ask kit.designs kitGuide`.

1. Know what a reader needs to see or decide, one question per tile.
2. Find the component that answers it.
3. Make the answers it needs.
4. Write the page, and check it until every row is ok. Then look at it.

Every part of the kit is an arc of its own. An ask names the arc, then the key:

| Ask | For |
|---|---|
| `ask kit.builder kitGuide` | Create and revise desks through the board or an agent |
| `ask kit.scripts kitGuide` | Fetch or work out something no key here has: write a script, and a person approves it |
| `ask kit library` | Discover published templates, patterns and live tiles in this world. See `kit.builder kitGuide` for imports and upgrades |
| `ask kit catalogue` | The kit in Roam, with working examples and temporary configuration |
| `ask kit choose` | search by question, with optional `query` and `kind` (component, pattern or template) |
| `ask kit.designs kitGuide` | how to reuse patterns, bind their tiles and start with a whole desk |
| `ask kit.<component> kitGuide` | how to use it well. The names are below |
| `ask kit.<component> example` | a page that shows it at work |
| `ask kit.<component> shape` | every option. Long: ask one at a time |
| `ask kit.data kitGuide` | how to make an answer from your data |
| `ask kit.page kitGuide` | how to write a page, and how one tile steers another. Also has `example` and `shape` |
| `ask kit.tabs kitGuide` | how one page holds a whole desk: tabs, what stays above them, and a press that opens one. Also has `example` |
| `ask kit.sidebar kitGuide` | how several pages stand beside each other, with a list of them at the left |
| `ask kit.work kitGuide` | how a page sends work to Arc, shows runs and conversations, and keeps replies |
| `ask kit.own kitGuide` | how to change a component, or write a new one |
| `ask kit.rules kitGuide` | how a page should read. Before you write titles and options |
| `ask <your page> check` | whether it works. `ask kit check '{"page": "<arc>/<key>"}'` for a key that answers with a page |
| `ask kit look '{"page": "<your page>"}'` | a picture of it. Open the file it names |
| `ask kit world` | a page of this world's arcs: what each is, what it can be asked, what it answers, and what it cites and why |

The components, by what they are for:

| | |
|---|---|
| Numbers | `kit.figures` `kit.formula` `kit.chart` `kit.multiples` `kit.slope` `kit.ranges` `kit.distribution` `kit.limits` |
| Parts of a whole | `kit.members` `kit.stack` `kit.treemap` `kit.bridge` `kit.flow` |
| Two sets of names | `kit.heatmap` `kit.outcomes` `kit.cells` |
| Time | `kit.timeline` `kit.calendar` `kit.activity` `kit.lanes` `kit.trace` |
| Things and how they stand | `kit.grid` `kit.record` `kit.compare` `kit.network` `kit.tubes` `kit.tables` `kit.stages` `kit.steps` `kit.queue` |
| Words | `kit.text` `kit.reader` `kit.claims` `kit.changes` `kit.diff` |
| Tiles that depend on what was picked | `kit.part` |
| Steering a page | `kit.filters` `kit.words` `kit.scrubber` `kit.levers` `kit.settings` |
| Doing something from it | `kit.press` `kit.send` `kit.chat` `kit.reply` `kit.queue` `kit.query` |

They are tools, not a method. None knows a subject, and the names of states, stages and kinds are always yours.

For a missing interaction, see the shared contribution process in `kit.own kitGuide`.
