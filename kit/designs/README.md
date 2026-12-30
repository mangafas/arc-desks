# Production designs

Each folder is one entry in The kit. Its guide supplies the questions in `kit choose`. Its example supplies the
page that people see in Roam and agents get from `example`. See [the author guide](../arcs/kit.designs.md).

- A `pattern.<name>` has an ordered object of slots, each a complete tile. Bind fields by slot name.
- A `template.<name>` has a page. To supply synthetic data, export `illustrate(view, args)` from its own
  `data.ts`. Only that template gets this key. No design is registered as a world's starting page.
- Run the checker on every tab and exercise the selections. A new interaction belongs in a shared component
  with a guide, schema, example and tests. A different arrangement of the same interactions belongs here.

## Audit against the existing designs

| Original | Production coverage and boundaries |
| --- | --- |
| Full desk, beside a session, board | Pages and tabs, Roam's session frame and board pins. Resizing and dragging the old board layout are outside the page format. |
| Old component gallery | The production registry, guides and example pages feed the catalogue. The older gallery remains available for comparing experimental drawings. |
| Today, Names | Review and detail patterns, filters, figures with trails, queue, bridge, multiples, sortable grouped grid and record. A record is inline. The selected name carries into Names for dates, loss and sensitivities. |
| Concentration, Heatmaps | Treemap, limits, slope, matrix and underlying names. A selected cell narrows the names within the active book filters. |
| Curves, Scenarios | Scrubber, rating choice, windowed line, sector selection, levers, presets, sensitivity ranges and outcome cells. A sector selection isolates the series. |
| Losses, Hedges | Distribution with a movable cut, ranges, contributions, flows, weighted comparison and stacked maturity bars. |
| Explore | Settings steer a part with a heatmap, bars, dots or rows. One bar per pair preserves signed measures and selection of individual pairs. |
| Pipeline, Calendar | Movable stages and steps, month and timeline. Moves and queue answers are temporary. The step history stays as recorded. |
| Agent, Trace | Lanes, one wake, activity, replayable trace and window composition. Choosing a wake carries into Trace. The history is invented and starts no agent. |
| Changes, Evidence, Trials | Dependency marks from the selected change, diff, claims and cited passages, rates, costs and trial details. |
| Community garden | Reuses all three patterns for daily tasks, planting records and field observations, independently of the book. |

The credit design shares its deterministic data with the original experiment. The production path imports no
experimental renderer. Data comes from code because filtering and calculations depend on selections. Markdown
covers guidance. A second database, graph or model would duplicate these inputs or invent a live action.
