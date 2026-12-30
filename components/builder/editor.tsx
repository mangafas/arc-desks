import { useState } from "react";
import { partsOf, specOf, spoken } from "../../kit/fit.ts";
import type { Page, Tile } from "../../kit/specs.ts";
import { NAMES } from "../index.ts";
import { Options } from "../options.tsx";
import css from "./builder.module.css";
import { label, type Release } from "./library.tsx";

type Source = { arc: string; key: string };
type Props = {
	find: (query: string, key: string) => Promise<Source[]>;
	name: string;
	pages: Page[];
	change: (update: { pages?: Page[]; name?: string }) => void;
	at: number;
	page: (index: number) => void;
	tab: string | undefined;
	turn: (id?: string) => void;
	designs: Readonly<Record<string, string>>;
	releases: Release[];
	imported: (r: Release) => Promise<Page>;
	example: (id: string) => Promise<Page>;
	run: (label: string, fn: () => Promise<void>) => Promise<void>;
	invalid: boolean;
	block: (flag: boolean) => void;
};
function Field({ label, value, edit }: { label: string; value: string; edit: (v: string) => void }) {
	return (
		<label>
			{label}
			<input aria-label={label} value={value} onChange={(e) => edit(e.target.value)} />
		</label>
	);
}

function Order({
	kind,
	index,
	count,
	move,
}: {
	kind: string;
	index: number;
	count: number;
	move: (to: number | null) => void;
}) {
	return (
		<div className={css.row}>
			<button
				type="button"
				aria-label={`Move ${kind} earlier`}
				disabled={index <= 0}
				onClick={() => move(index - 1)}
			>
				Earlier
			</button>
			<button
				type="button"
				aria-label={`Move ${kind} later`}
				disabled={index >= count - 1}
				onClick={() => move(index + 1)}
			>
				Later
			</button>
			<button type="button" onClick={() => move(null)}>
				Remove {kind}
			</button>
		</div>
	);
}
function moved<T>(items: readonly T[], index: number, to: number | null) {
	const result = [...items];
	const [item] = result.splice(index, 1);
	if (to !== null) result.splice(to, 0, item!);
	return result;
}

export function Editor({
	name,
	pages,
	change,
	at,
	page,
	tab,
	turn,
	designs,
	releases,
	imported,
	example,
	run,
	invalid,
	block,
	find,
}: Props) {
	const [selected, pick] = useState(0);
	const [component, choose] = useState("text");
	const current = pages[at];
	const tabs = current?.tabs ?? [];
	const index = tabs.findIndex((t) => t.id === tab);
	const section = tabs[index] ?? current;
	const tiles = section?.tiles ?? [];
	const tile = tiles[selected];
	const update = (patch: Partial<Page>) => change({ pages: pages.with(at, { ...current!, ...patch }) });
	const setTabs = (list: typeof tabs) => update({ tabs: list.length ? list : undefined });
	const selectTab = (id?: string) => {
		turn(id);
		pick(0);
	};
	const go = (i: number) => {
		page(i);
		pick(0);
	};
	const setTiles = (items: Tile[], reflow = false) => {
		// A named grid has fixed slots. A structural edit switches only this section to flow layout.
		const next =
			reflow && section?.layout
				? { layout: undefined, tiles: items.map(({ area: _, ...t }) => t) }
				: { tiles: items };
		if (index < 0) update(next);
		else setTabs(tabs.with(index, { ...tabs[index]!, ...next }));
	};
	const add = async () => {
		const pattern = component.startsWith("kit.pattern.");
		const release = releases.find((r) => component === `library.${r.item}`);
		let additions: readonly Tile[];
		if (release) additions = (await imported(release)).tiles!;
		else if (component === "text") additions = [{ title: "Note", component: "text", data: "", wide: true }];
		else {
			const p = await example(pattern ? component : `kit.${component}`);
			const examples = partsOf(p).flatMap((part) => part.tiles);
			const match = examples.find((t) => t.component === component);
			additions = pattern || !match ? examples : [match];
		}
		setTiles([...tiles, ...additions.map(({ area: _, ...t }) => t)], true);
		pick(tiles.length);
	};
	const tabId = () => {
		let i = tabs.length + 1;
		while (tabs.some((t) => t.id === `tab-${i}`)) i++;
		return `tab-${i}`;
	};
	return (
		<div className={css.editor}>
			<section>
				<Field label="Desk name" value={name} edit={(name) => change({ name })} />
				<fieldset disabled={invalid} className={css.shell}>
					<div className={css.row}>
						<h3>Pages</h3>
						<select aria-label="Page" value={at} onChange={(e) => go(Number(e.target.value))}>
							{pages.map((p, i) => (
								<option key={`${i}-${p.title}`} value={i}>
									{p.title}
								</option>
							))}
						</select>
						<button
							type="button"
							onClick={() => {
								change({ pages: [...pages, { title: "New page", tiles: [] }] });
								go(pages.length);
							}}
						>
							Add page
						</button>
					</div>
					{current && (
						<>
							<Order
								kind="page"
								index={at}
								count={pages.length}
								move={(to) => {
									change({ pages: moved(pages, at, to) });
									go(to ?? Math.max(0, at - 1));
								}}
							/>
							<Field label="Page title" value={current.title} edit={(title) => update({ title })} />
							<Field label="Page note" value={current.note ?? ""} edit={(note) => update({ note })} />
							<div className={css.row}>
								<h3>Tabs</h3>
								<select
									aria-label="Tab"
									value={tab ?? ""}
									onChange={(e) => selectTab(e.target.value || undefined)}
								>
									<option value="">Page tiles</option>
									{tabs.map((t) => (
										<option key={t.id} value={t.id}>
											{t.title}
										</option>
									))}
								</select>
								<button
									type="button"
									onClick={() => {
										const id = tabId();
										setTabs([...tabs, { id, title: "New tab", tiles: [] }]);
										selectTab(id);
									}}
								>
									Add tab
								</button>
							</div>
							{index >= 0 && (
								<>
									<Order
										kind="tab"
										index={index}
										count={tabs.length}
										move={(to) => {
											setTabs(moved(tabs, index, to));
											if (to === null) selectTab();
										}}
									/>
									<Field
										label="Tab title"
										value={tabs[index]!.title}
										edit={(title) => setTabs(tabs.with(index, { ...tabs[index]!, title }))}
									/>
								</>
							)}
							<h3>Tiles</h3>
							{tiles.length > 0 && (
								<select aria-label="Tile" value={selected} onChange={(e) => pick(Number(e.target.value))}>
									{tiles.map((t, i) => (
										<option key={`${i}-${t.title}`} value={i}>
											{t.title} · {t.component}
										</option>
									))}
								</select>
							)}
							{tile && (
								<Order
									kind="tile"
									index={selected}
									count={tiles.length}
									move={(to) => {
										setTiles(moved(tiles, selected, to), true);
										pick(to ?? Math.max(0, selected - 1));
									}}
								/>
							)}
							{section?.layout && (
								<p>Adding, moving or removing tiles switches this section to automatic layout.</p>
							)}
							<div className={css.row}>
								<select
									aria-label="Component or pattern"
									value={component}
									onChange={(e) => choose(e.target.value)}
								>
									<optgroup label="World library">
										{releases
											.filter((r) => r.kind === "tile")
											.map((r) => (
												<option key={r.item} value={`library.${r.item}`}>
													{label(r)}
												</option>
											))}
									</optgroup>
									<optgroup label="Patterns">
										{Object.entries(designs)
											.filter(([id]) => id.startsWith("kit.pattern."))
											.map(([id, label]) => (
												<option key={id} value={id}>
													{label}
												</option>
											))}
									</optgroup>
									<optgroup label="Components">
										{NAMES.filter((n) => n !== "builder")
											.sort()
											.map((n) => (
												<option key={n} value={n}>
													{spoken(n)}
												</option>
											))}
									</optgroup>
								</select>
								<button type="button" onClick={() => run("Adding…", add)}>
									Add tile
								</button>
							</div>
						</>
					)}
				</fieldset>
			</section>
			{tile ? (
				<Configure
					key={`${at}-${tab}-${selected}-${tile.component}`}
					tile={tile}
					releases={releases}
					imported={imported}
					find={find}
					run={run}
					change={(next) => setTiles(tiles.with(selected, next))}
					block={block}
				/>
			) : (
				<section>
					<h2>{current ? "Choose a component or pattern" : "Add a page to begin"}</h2>
				</section>
			)}
		</div>
	);
}

type Config = Pick<Props, "run" | "find" | "imported" | "releases"> & {
	tile: Tile;
	change: (t: Tile) => void;
	block: (flag: boolean) => void;
};
const pretty = (value: unknown) => JSON.stringify(value, null, 2);
function Configure({ tile, change, block, find, run, imported, releases }: Config) {
	const { ask, options, data, component, title, wide, bare, note, ...links } = tile;
	const [sources, list] = useState<Source[]>();
	const [raw, writing] = useState<{ label: string; text: string }>();
	const [bad, report] = useState<{ label: string; text: string }>();
	function json(label: string, value: unknown, apply: (v: unknown) => void, object = true) {
		const broken = bad?.label === label;
		return (
			<label>
				{label}
				<textarea
					aria-label={label}
					rows={Math.min(12, Math.max(3, pretty(value).split("\n").length))}
					disabled={!!bad && !broken}
					aria-invalid={broken}
					spellCheck={false}
					value={broken ? bad.text : raw?.label === label ? raw.text : pretty(value)}
					onBlur={() => writing(undefined)}
					onChange={(e) => {
						const text = e.target.value;
						writing({ label, text });
						try {
							const v = JSON.parse(text);
							if (object && (!v || Array.isArray(v) || typeof v !== "object")) throw new Error();
							apply(v);
							report(undefined);
							block(false);
						} catch {
							report({ label, text });
							block(true);
						}
					}}
				/>
				{broken && <span role="alert">Enter a valid JSON {object ? "object" : "value"}.</span>}
			</label>
		);
	}
	return (
		<section>
			<h2>{spoken(component)}</h2>
			<Field label="Tile title" value={title} edit={(title) => change({ ...tile, title })} />
			<Field label="Note" value={note ?? ""} edit={(note) => change({ ...tile, note })} />
			<div className={css.row}>
				<button type="button" aria-pressed={!!wide} onClick={() => change({ ...tile, wide: !wide })}>
					Full width
				</button>
				<button type="button" aria-pressed={!!bare} onClick={() => change({ ...tile, bare: !bare })}>
					Hide frame
				</button>
			</div>
			<div className={css.row}>
				<h3>Source</h3>
				<button
					type="button"
					disabled={!!bad}
					aria-pressed={!ask}
					onClick={() => ask && change({ ...tile, ask: undefined, data: specOf(tile).none ?? [] })}
				>
					Inline
				</button>
				<button
					type="button"
					disabled={!!bad}
					aria-pressed={!!ask}
					onClick={() => !ask && change({ ...tile, data: undefined, ask: { arc: "", key: "" } })}
				>
					Arc key
				</button>
			</div>
			{releases.some((r) => r.kind === "tile") && (
				<label>
					Shared calculation or data
					<select
						aria-label="Shared source"
						disabled={!!bad}
						value=""
						onChange={(e) => {
							const release = releases.find((r) => r.item === e.target.value);
							if (release)
								void run("Connecting…", async () => {
									const source = (await imported(release)).tiles![0]!.ask;
									change({ ...tile, data: undefined, ask: source });
								});
						}}
					>
						<option value="">Choose a live binding</option>
						{releases
							.filter((r) => r.kind === "tile")
							.map((r) => (
								<option key={r.item} value={r.item}>
									{label(r)}
								</option>
							))}
					</select>
				</label>
			)}
			{ask ? (
				<>
					<Field label="Arc" value={ask.arc} edit={(arc) => change({ ...tile, ask: { ...ask, arc } })} />
					<Field label="Key" value={ask.key} edit={(key) => change({ ...tile, ask: { ...ask, key } })} />
					<div className={css.row}>
						<button
							type="button"
							onClick={() => run("Finding sources…", async () => list(await find(ask.arc, ask.key)))}
						>
							Find sources
						</button>
						{sources?.length === 0 && <small>No matches. Try part of an arc name and leave Key empty.</small>}
						{sources?.map(({ arc, key }) => (
							<button
								key={`${arc}/${key}`}
								type="button"
								onClick={() => {
									change({ ...tile, ask: { ...ask, arc, key } });
									list(undefined);
								}}
							>
								{arc} · {key}
							</button>
						))}
					</div>
					{json("Arguments", ask.args ?? {}, (args) =>
						change({ ...tile, ask: { ...ask, args: args as Record<string, unknown> } }),
					)}
				</>
			) : typeof data === "string" ? (
				<label>
					Text
					<textarea
						aria-label="Text"
						rows={6}
						value={String(data ?? "")}
						onChange={(e) => change({ ...tile, data: e.target.value })}
					/>
				</label>
			) : (
				json("Inline data", data ?? null, (data) => change({ ...tile, data }), false)
			)}
			<Options
				tile={tile}
				text={pretty(options ?? {})}
				edit={(text) => change({ ...tile, options: JSON.parse(text) })}
			/>
			{json("Options", options ?? {}, (value) => change({ ...tile, options: value as Tile["options"] }))}
			<details>
				<summary>Interactions and layout</summary>
				{json("Tile settings", links, (value) =>
					change({ ...(value as typeof links), component, title, note, wide, bare, ask, data, options }),
				)}
			</details>
		</section>
	);
}
