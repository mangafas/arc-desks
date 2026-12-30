# How a page should read

**One question per tile.** The title is what the tile shows, in a few words: "Late by route". Put what matters most first
and wide: often `figures`.

**No more pages than kinds of work.** What shares filters goes in tabs of one page: `ask kit.tabs kitGuide`. Several kinds of work
get a page each and a sidebar: `ask kit.sidebar kitGuide`. A kind of thing that is named in many places gets one page of its
own, and every name leads there. Four to six tiles are
plenty for one view, and more goes in another tab, which keeps what they picked: `ask kit.tabs kitGuide`.

**Numbers.** Say the unit once, in `unit`. Never put it in the title and the values too. Use as few `digits` as the
decision needs. Set `signed` on a change. A negative is red by itself; `red: false`
stops that.

**Colour** means something or is left out. One accent, one second colour, the rest grey. That is why a chart colours two
series at most: pick them with `highlight`. Two hues in a heatmap (`diverging`) are for values either side of zero.

**Say what the data is.** The page's `note` has its source and its date. If it is made up, that is the first thing it
says.

**Let pressing pay.** If a reader will ask "which ones?", let one tile set what another lists.

**Nothing about the screen itself.** No "press one to open it", no "this table shows". What was chosen is said by itself as
`Rating: A or better`. Names are the ones people use; `help` explains one that is short.

**Never empty at first.** Before anyone presses, each tile shows the first thing, the newest or all of it. A search starts with
something worth reading.

**Nothing to show is an answer.** The component says so itself, as it does for loading and failure. Don't make up a row
to fill a gap.

**Narrow screens.** Every tile goes full width. Put the columns that matter first. A table or heatmap is drawn smaller
until it fits, so one with many columns is hard to read there.

**No card scrolls.** The owner asked for this on 27 December 2026, and it wins over a bag that says rows scroll inside their own
box. Every row and column is on the page. The kit does it by itself, so leave `overflow` out of a component of your own. Give a
table with more than about seven columns `wide: true`, and hide the columns few people need: they stay under `Columns`.
