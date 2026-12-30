# Your own component

First try options in the catalogue and combine tiles with `kit.designs kitGuide`. If another desk could use the same
arrangement, add a pattern. When an interaction is missing, extend the shared component or contribute a new one.
Keep subject-specific names and calculations in the desk. Paths here start in `plugin/`.

## Change one

Everything about it is in `components/<name>/`: `spec.ts` says what it takes and what can be wrong with it, `tile.tsx` draws
it, `guide.md` is its guide and `example.json` a page that shows it. The kit's own drawings are in `ui/`, where several
share styles; `tile.tsx` says which. Then `./roam apply`.

## Write one

This one, `tally`, draws a word and a row of dots for each row. It is one folder, `components/tally/`, and a line in two
lists.

**1. `spec.ts`** says what it takes. `check` and `shape` read it here.

```ts
import { arr, int, obj, opt, str } from "@earendil-works/pi-schema";
import { component } from "../spec.ts";

export default component()({
	data: arr(obj({ id: str(), label: str(), count: int({ minimum: 0 }) }, { open: true })),
	options: obj({ mark: opt(str()) }),
});
```

**2. `tile.tsx`** draws it. `said` has the tile's title as `label`, and which row is pressed.

```tsx
import { State } from "../../ui/state.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";
import css from "./tally.module.css";

type Item = { readonly id: string; readonly label: string; readonly count: number };
export default drawing(spec, ({ options: { mark = "●" }, said, list, onOpen }) => (
	<State empty={list().length === 0 ? "Nothing to count." : undefined}>
		<ul className={css.tally} aria-label={said.label}>
			{list<Item>().map((item) => (
				<li key={item.id}>
					<button type="button" aria-pressed={said.selected === item.id} onClick={() => onOpen?.(item.id)}>
						{item.label} {mark.repeat(item.count)}
					</button>
				</li>
			))}
		</ul>
	</State>
));
```

**3. `tally.module.css`** styles it. Any CSS works. Roam's own colours and type are variables such as
`--semantic-color-text-primary` and `--semantic-typography-ui-secondary`, and follow light and dark.

```css
.tally {
	margin: 0;
	padding: 0;
	list-style: none;
	font: var(--semantic-typography-ui-secondary);
}
```

**4. `guide.md`** is its guide, with the headings `## Answers`, `## Not for` and `## Use it well`, as the others have.
**5. `example.json`** is a page that shows it, with its figures in `data`. They make it an arc: `./arc sync` once.

```json
{
	"title": "Tally",
	"tiles": [{ "title": "Seen", "component": "tally", "data": [{ "id": "a", "label": "Robin", "count": 3 }] }]
}
```

**6. The two lists**: `import tally from "./tally/spec.ts";` and `tally,` in `components/index.ts`, and the same with
`tile.tsx` in `components/tiles.ts`.

Then use it on a page, and:

```
./roam apply
./arc sync
./arc ask <your page> check
./arc ask kit look '{"page": "<your page>"}'
```

## Worth knowing

- **All that `spec.ts` can say** is in `components/spec.ts`, each with what it is for. The ones needed most:
- **An answer that is no list of rows**: `whole: true`, and the drawing takes it as `value`. `pressed` says what in it can be
  pressed; without it, nothing can. `network` does this.
- **Columns the options name**: say them in `named`, and `check` finds one that isn't in the answer, or holds no numbers.
- **What it can't draw truthfully**: return why in `untrue`, in words an author can act on.
- **The room it has**: in a plain page, what it needs. `room: () => "short"` or `"tall"` gives it a height of its own, and
  `"listed"` is as tall as what is in it. Never make it scroll. Put what may be too wide in `Fit` (`ui/fit.tsx`), which zooms it out. With `"full": true` on the page and `"bare": true` on the tile, the
  window. For the whole height, make it `flex: 1` with `min-block-size: 0`.
- **To steer other tiles**, call `onOpen` with a row's `id`. The page's `sets` does the rest. If nothing in it can be pressed,
  say `still: () => "tally"`.
- **To steer without a row**, take `steer`, as `scrubber` does.
- **To use the props of a drawing in `ui/`**, name them: `component<Omit<ChartProps, Given>>()`. It doesn't compile when the
  drawing and the options move apart.
- **Packages**: `react` and `@earendil-works/elanor-react` come with Roam. Any other has to be in the plugin's own
  `node_modules`; Ag Grid is.
- `./roam apply` says when the code doesn't build.
