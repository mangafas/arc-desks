// The panel at the right of a page: its settings by category, what each does to a figure, the setups people saved, and the
// page's cards. A page has it when a component of it stands `beside` the tiles, or when it says `arrange`. The page keeps
// what is chosen; this shows it and changes it.
import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Card } from "./arrange.ts";
import { specOf, spoken } from "./kit/fit.ts";
import type { Tile } from "./kit/specs.ts";
import type { Fetch } from "./page.tsx";
import css from "./panel.module.css";
import { type Held, type Hold, SettingsTile, useDraft } from "./steer.tsx";
import {
	Field,
	isMoved,
	putting,
	type Setting,
	type SettingsProps,
	saying,
	standing,
	type Told,
} from "./ui/controls.tsx";
import { show } from "./ui/format.ts";
import { Grid } from "./ui/grid.tsx";
import { Icon } from "./ui/icon.tsx";
import type { Json, Row } from "./ui/types.ts";

/** What a page gives its panel. Without it there is none, and settings are drawn where their tile is. */
export type Place = {
	/** The page's name in its address. Setups are kept under it. */
	readonly page: string | undefined;
	/** The parts of the page in sight, each with its cards. A card moves within its part. */
	readonly parts: readonly (readonly Card[])[];
	readonly arrange: (part: number, cards: readonly Card[]) => void;
	/** The cards as the page has them, again. Nothing where nobody arranged them. */
	readonly restore: (() => void) | undefined;
	/** The card that was pressed: the panel is about it alone. */
	readonly picked: number | undefined;
	readonly pick: (at: number | undefined) => void;
	/** Marks the cards that ask with these names. */
	readonly light: (names: readonly string[]) => void;
	/** Beside the page's title. */
	readonly head: HTMLElement | null;
	/** What the panel is open on. */
	readonly open: string | undefined;
	readonly turn: (to: string | undefined) => void;
	/** No room beside the cards: it lies over them. */
	readonly over: boolean;
	/** A phone's width: one button in the page's head in place of the strip. */
	readonly narrow: boolean;
	readonly fetch: Fetch;
	readonly held: Held;
};
export const PanelPlace = createContext<Place | undefined>(undefined);
export const [ALL, ONE, CARDS] = ["All", "Settings", "Cards"] as const;

/** The names a tile asks with. */
export const asksWith = (tile: Tile): readonly string[] =>
	Object.values(tile.ask?.args ?? {}).flatMap((value) =>
		typeof value === "string" && value.startsWith("$") ? [value.slice(1)] : [],
	);

/** A figure each setting is tried on. */
export type Effect = {
	readonly label: string;
	readonly arc: string;
	readonly key: string;
	readonly args?: Readonly<Record<string, unknown>>;
	readonly unit?: string;
	readonly digits?: number;
};
type Props = Pick<SettingsProps, "label"> & {
	readonly presets?: { label: string; values: Record<string, unknown> }[];
	readonly rows: readonly Row[];
	/** The page's name for each setting. */
	readonly sets: Readonly<Record<string, string>>;
	readonly held: Held;
	readonly hold: Hold;
	readonly effect?: Effect;
};
/** Settings in the panel, or where their tile is on a page that has none. */
export function PanelTile(props: Props) {
	const place = useContext(PanelPlace);
	const { effect: _, ...plain } = props;
	return place ? <SidePanel {...props} place={place} /> : <SettingsTile {...plain} />;
}

type Setup = { readonly name: string; readonly by?: string; readonly values: Told };
/** Numbers typed one after the other in the same box are one step back. */
const STEP = 1500;
const plural = (count: number) => (count === 1 ? "1 changed" : `${count} changed`);

export function SidePanel({ rows, sets, held, hold, presets = [], effect, place }: Props & { readonly place: Place }) {
	const { parts, picked, pick, open, turn, head, over, narrow, page, fetch, light } = place;
	const settings = rows as unknown as readonly Setting[];
	const names = Object.entries(sets);
	const nameOf = (setting: Setting) => names.find(([, id]) => id === setting.id)?.[0];
	const [draft, move] = useDraft<Told>((values) =>
		hold(
			Object.fromEntries(names.map(([name, id]) => [name, values[id] ?? null])),
			// A choice is called what the reader picked, not what the key takes.
			Object.fromEntries(
				names.flatMap(([name, id]) => {
					const label = settings
						.find((s) => s.id === id)
						?.options?.find((option) => option.id === values[id])?.label;
					return label ? [[name, label]] : [];
				}),
			),
		),
	);
	const values: Told = draft ?? Object.fromEntries(names.map(([name, id]) => [id, held[name] ?? null]));
	const moved = settings.filter((setting) => isMoved(setting, values));

	const [steps, setSteps] = useState<readonly { readonly values: Told; readonly by: string; readonly at: number }[]>(
		[],
	);
	const change = (next: Told, by = "") => {
		const now = Date.now();
		setSteps((was) => {
			const last = was.at(-1);
			if (by && last?.by === by && now - last.at < STEP) return [...was.slice(0, -1), { ...last, at: now }];
			return [...was.slice(-49), { values, by, at: now }];
		});
		move(next);
	};
	const put = (setting: Setting, value: unknown) => change(putting(setting, values, value), setting.id);
	const undo = () => {
		const last = steps.at(-1);
		if (!last) return;
		setSteps(steps.slice(0, -1));
		move(last.values);
	};

	const categories = [...new Set(settings.flatMap(({ category }) => (category ? [category] : [])))];
	const several = categories.length > 1;
	const entries = [...(several ? [ALL, ...categories] : settings.length > 0 ? [ONE] : []), CARDS];
	const at = open !== undefined && !entries.includes(open) ? entries[0]! : open;
	const whole = at === ALL || at === ONE;
	const cards = parts.flat();
	const card = cards.find((one) => one.at === picked);
	const reached = (one: Card) => {
		const asked = asksWith(one.tile);
		return settings.filter((setting) => asked.includes(nameOf(setting) ?? ""));
	};
	const [words, search] = useState("");
	const found = (setting: Setting) =>
		`${setting.category ?? ""} ${setting.label} ${setting.help ?? ""}`
			.toLowerCase()
			.includes(words.trim().toLowerCase());
	const listed = card
		? reached(card)
		: whole
			? settings.filter(found)
			: settings.filter(({ category }) => category === at);
	const [typing, type] = useState<string>();
	const tried = useTried({ effect: at && at !== CARDS ? effect : undefined, listed, typing, values, held, fetch });

	const field = (setting: Setting) => {
		const name = nameOf(setting);
		const lit = () => name && light([name]);
		return (
			// biome-ignore lint/a11y/noStaticElementInteractions: pointing at a setting marks the cards it changes; nothing is pressed here
			<div
				key={setting.id}
				onPointerEnter={lit}
				onPointerLeave={() => light([])}
				onFocus={() => {
					lit();
					type(setting.id);
				}}
				onBlur={() => light([])}
			>
				<Field
					setting={setting}
					value={standing(setting, values)}
					moved={moved.includes(setting)}
					onChange={(next) => put(setting, next)}
				>
					{effect && tried[setting.id] && (
						<Line
							setting={setting}
							effect={effect}
							tried={tried[setting.id]!}
							now={standing(setting, values)}
							onPick={(next) => put(setting, next)}
						/>
					)}
				</Field>
			</div>
		);
	};
	const grouped = (some: readonly Setting[]) =>
		[...Map.groupBy(some, ({ category }) => category ?? "")].map(([category, mine]) => (
			<section key={category} aria-label={category || undefined}>
				{category && <h3>{category}</h3>}
				{mine.map(field)}
			</section>
		));
	const press = (entry: string) => {
		if (at === entry && !card) return turn(undefined);
		pick(undefined);
		turn(entry);
	};
	const toggle = useRef(() => {});
	toggle.current = () => turn(at ? undefined : entries[0]);
	useEffect(() => {
		const pressed = (event: KeyboardEvent) => {
			if (event.key.toLowerCase() !== "s" || event.metaKey || event.ctrlKey || event.altKey) return;
			const on = event.target as HTMLElement | null;
			if (on?.closest?.("input, textarea, select, [contenteditable]") || document.querySelector("dialog:modal"))
				return;
			toggle.current();
		};
		window.addEventListener("keydown", pressed);
		return () => window.removeEventListener("keydown", pressed);
	}, []);
	const strip = (
		<nav className={css.strip} aria-label="Settings" data-arc-strip>
			{entries.map((entry) => {
				const count = entry === ONE ? moved.length : moved.filter(({ category }) => category === entry).length;
				return (
					<button
						key={entry}
						type="button"
						aria-pressed={at === entry && !card}
						title={entry === entries[0] ? "S" : undefined}
						onClick={() => press(entry)}
					>
						{entry}
						{count > 0 && <i>{count}</i>}
					</button>
				);
			})}
		</nav>
	);
	return (
		<div className={css.side} data-over={over || undefined} data-narrow={narrow || undefined}>
			{at && (
				<aside className={css.panel} aria-label="Settings" data-arc-panel>
					{narrow && (
						<div className={css.close}>
							{strip}
							<button type="button" className={css.icon} aria-label="Close" onClick={() => turn(undefined)}>
								<Icon name="close" />
							</button>
						</div>
					)}
					{card ? (
						<>
							<CardHead card={card} place={place} />
							{grouped(listed)}
							{listed.length === 0 && settings.length > 0 && <p>No setting changes this card</p>}
						</>
					) : at === CARDS ? (
						<Cards place={place} />
					) : (
						<>
							{whole && settings.length > 6 && (
								<input
									type="search"
									aria-label="Search settings"
									placeholder="Search"
									value={words}
									onChange={(event) => search(event.currentTarget.value)}
								/>
							)}
							<Setups {...{ settings, values, presets, page, fetch }} onPick={(next) => change(next)} />
							{grouped(listed)}
							{listed.length === 0 && <p>Nothing found</p>}
						</>
					)}
				</aside>
			)}
			{!narrow && strip}
			{head &&
				createPortal(
					<span className={css.chips}>
						{moved.map((setting) => (
							<button
								key={setting.id}
								type="button"
								title={`Usual: ${saying(setting, setting.start)}`}
								aria-label={`${setting.label}: ${saying(setting, standing(setting, values))}. Back to the usual`}
								onClick={() => put(setting, setting.start ?? null)}
							>
								{setting.label}: {saying(setting, standing(setting, values))}
								<Icon name="close" />
							</button>
						))}
						{steps.length > 0 && (
							<button type="button" data-plain onClick={undo}>
								Undo
							</button>
						)}
						{moved.length > 0 && (
							<button type="button" data-plain onClick={() => change({})}>
								Reset
							</button>
						)}
						{narrow && (
							<button type="button" data-plain onClick={() => turn(at ? undefined : entries[0])}>
								Settings{moved.length > 0 && ` ${moved.length}`}
							</button>
						)}
					</span>,
					head,
				)}
		</div>
	);
}

/** Which setup is in use, and how far from it the reader has gone. Saved ones are the team's. */
function Setups(props: {
	readonly settings: readonly Setting[];
	readonly values: Told;
	readonly presets: readonly { readonly label: string; readonly values: Told }[];
	readonly page: string | undefined;
	readonly fetch: Fetch;
	readonly onPick: (values: Told) => void;
}) {
	const { settings, values, presets, page, fetch, onPick } = props;
	const [saved, setSaved] = useState<readonly Setup[]>([]);
	const [based, base] = useState("Usual");
	const [naming, name] = useState<string>();
	const [error, fail] = useState("");
	const ask = async (key: string, args: Record<string, unknown>) => {
		try {
			const { status, value, error } = await fetch("kit", key, { page, ...args });
			if (status !== "ok" && status !== "empty") throw new Error(error ?? status);
			setSaved((value ?? []) as unknown as readonly Setup[]);
			fail("");
			return true;
		} catch (problem) {
			fail(problem instanceof Error ? problem.message : String(problem));
			return false;
		}
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: read once for each page
	useEffect(() => {
		if (page) void ask("setups", {});
	}, [page]);
	const all: readonly Setup[] = [
		{ name: "Usual", values: {} },
		...presets.map((one) => ({ name: one.label, values: one.values })),
		...saved,
	];
	const away = (one: Setup) =>
		settings.filter((setting) => standing(setting, values) !== standing(setting, one.values)).length;
	const on = all.find((one) => away(one) === 0);
	const from = on ?? all.find((one) => one.name === based) ?? all[0]!;
	const save = async () => {
		const called = naming?.trim();
		if (!called) return;
		const held = Object.fromEntries(
			settings.filter((setting) => isMoved(setting, values)).map((setting) => [setting.id, values[setting.id]]),
		);
		if (await ask("saveSetup", { name: called, values: held })) {
			base(called);
			name(undefined);
		}
	};
	return (
		<div className={css.setups}>
			<label>
				Setup
				<select
					aria-label="Setup"
					value={on ? on.name : ""}
					onChange={(event) => {
						const next = all.find((one) => one.name === event.currentTarget.value);
						if (!next) return;
						base(next.name);
						onPick(next.values);
					}}
				>
					{!on && (
						<option value="">
							{from.name}, {plural(away(from))}
						</option>
					)}
					{all.map((one) => (
						<option key={one.name} value={one.name}>
							{one.by ? `${one.name} · ${one.by}` : one.name}
						</option>
					))}
				</select>
			</label>
			{page && naming === undefined && !on && (
				<button type="button" onClick={() => name(saved.some((one) => one.name === based) ? based : "")}>
					Save
				</button>
			)}
			{page && on && saved.includes(on) && (
				<button
					type="button"
					aria-label={`Remove ${on.name}`}
					className={css.icon}
					onClick={() => void ask("saveSetup", { name: on.name })}
				>
					<Icon name="close" />
				</button>
			)}
			{naming !== undefined && (
				<form
					onSubmit={(event) => {
						event.preventDefault();
						void save();
					}}
				>
					<input
						ref={(box) => box?.focus()}
						aria-label="Name of the setup"
						placeholder="Name"
						maxLength={40}
						value={naming}
						onChange={(event) => name(event.currentTarget.value)}
						onKeyDown={(event) => event.key === "Escape" && name(undefined)}
					/>
					<button type="submit" disabled={!naming.trim()}>
						Save
					</button>
				</form>
			)}
			{error && <p role="alert">{error}</p>}
		</div>
	);
}

/** The cards of the page: which are shown, and in what order. */
function Cards({ place }: { readonly place: Place }) {
	const { parts, arrange, restore, pick } = place;
	return (
		<>
			{parts.map((cards, part) => {
				const move = (i: number, by: number) => {
					const next = [...cards];
					[next[i], next[i + by]] = [next[i + by]!, next[i]!];
					arrange(part, next);
				};
				return (
					// biome-ignore lint/suspicious/noArrayIndexKey: what stays above the tabs, then the open tab
					<ul key={part} className={css.cards}>
						{cards.map((card, i) => (
							<li key={card.at}>
								<input
									type="checkbox"
									aria-label={`Show ${card.tile.title}`}
									checked={!card.hidden}
									onChange={() =>
										arrange(
											part,
											cards.map((one) => (one === card ? { ...one, hidden: !one.hidden } : one)),
										)
									}
								/>
								<button type="button" onClick={() => pick(card.at)}>
									{card.tile.title}
								</button>
								<Arrows
									title={card.tile.title}
									up={i > 0}
									down={i < cards.length - 1}
									move={(by) => move(i, by)}
								/>
							</li>
						))}
					</ul>
				);
			})}
			{restore && (
				<button type="button" className={css.reset} onClick={restore}>
					Reset cards
				</button>
			)}
		</>
	);
}
function Arrows(props: {
	readonly title: string;
	readonly up: boolean;
	readonly down: boolean;
	readonly move: (by: number) => void;
}) {
	const { title, up, down, move } = props;
	return (
		<span className={css.arrows}>
			<button type="button" aria-label={`Move ${title} up`} disabled={!up} onClick={() => move(-1)}>
				↑
			</button>
			<button type="button" aria-label={`Move ${title} down`} disabled={!down} onClick={() => move(1)}>
				↓
			</button>
		</span>
	);
}

/** One card: its width, its order, and whether it is read as a table. */
function CardHead({ card, place }: { readonly card: Card; readonly place: Place }) {
	const { parts, arrange, pick } = place;
	const part = parts.findIndex((cards) => cards.some((one) => one.at === card.at));
	const cards = parts[part]!;
	const set = (more: Partial<Card>) =>
		arrange(
			part,
			cards.map((one) => (one.at === card.at ? { ...one, ...more } : one)),
		);
	const shown = cards.filter((one) => !one.hidden);
	const i = shown.findIndex((one) => one.at === card.at);
	const move = (by: number) => {
		const other = shown[i + by]!;
		arrange(
			part,
			cards.map((one) => (one.at === card.at ? other : one.at === other.at ? card : one)),
		);
	};
	const wide = card.wide ?? card.tile.wide === true;
	const pair = (label: string, words: readonly [string, string], second: boolean, pick: (second: boolean) => void) => (
		<fieldset className={css.pair} aria-label={label}>
			{words.map((word, n) => (
				<button key={word} type="button" aria-pressed={second === (n === 1)} onClick={() => pick(n === 1)}>
					{word}
				</button>
			))}
		</fieldset>
	);
	return (
		<>
			<header className={css.head}>
				<h2>{card.tile.title}</h2>
				<button
					type="button"
					className={css.icon}
					aria-label="Back to all settings"
					onClick={() => pick(undefined)}
				>
					<Icon name="close" />
				</button>
			</header>
			<div className={css.look}>
				{tables(card.tile) && pair("Shown as", ["Chart", "Table"], card.table === true, (table) => set({ table }))}
				{pair("Width", ["Half", "Full"], wide, (full) =>
					set({ wide: full === (card.tile.wide === true) ? undefined : full }),
				)}
				<Arrows title={card.tile.title} up={i > 0} down={i >= 0 && i < shown.length - 1} move={move} />
				<button
					type="button"
					onClick={() => {
						set({ hidden: !card.hidden });
						pick(undefined);
					}}
				>
					{card.hidden ? "Show" : "Hide"}
				</button>
			</div>
		</>
	);
}

/** Whether a tile is a drawing of rows, which can be read as a table too. */
export const tables = (tile: Tile): boolean => {
	const spec = specOf(tile);
	const room = spec.room?.((tile.options ?? {}) as never);
	return !spec.whole && !spec.tabled && (room === "short" || room === "tall") && spec.named !== undefined;
};
/** The rows behind a drawing, under the names the drawing has for them. */
export function CardTable({ tile, rows }: { readonly tile: Tile; readonly rows: readonly Row[] }) {
	const columns = useMemo(() => {
		const called = new Map<string, Record<string, unknown>>();
		const look = (value: unknown): void => {
			if (Array.isArray(value)) {
				value.forEach(look);
				return;
			}
			if (value === null || typeof value !== "object") return;
			const one = value as Record<string, unknown>;
			if (typeof one.id === "string" && typeof one.label === "string" && !called.has(one.id))
				called.set(one.id, one);
			Object.values(one).forEach(look);
		};
		look(tile.options);
		const named = specOf(tile).named?.((tile.options ?? {}) as never).columns ?? [];
		return [...new Set([...named, ...called.keys()])]
			.filter((id) => rows.some((row) => row[id] !== undefined))
			.map((id) => {
				const { label, unit, digits, signed } = called.get(id) ?? {};
				return {
					id,
					label: typeof label === "string" ? label : spoken(id),
					...(typeof unit === "string" && { unit }),
					...(typeof digits === "number" && { digits }),
					...(typeof signed === "boolean" && { signed }),
					...(rows.some((row) => typeof row[id] === "number") && { kind: "number" as const }),
				};
			});
	}, [tile, rows]);
	const lines = useMemo(() => rows.map((row, i) => ({ ...row, id: String(row.id ?? i) })), [rows]);
	return <Grid label={tile.title} rows={lines} columns={columns} />;
}

type Tried = { readonly at: readonly unknown[]; readonly figures: readonly (number | null)[] };
/** What a setting is tried at: the values people often take, its start and where it is. None for a name out of many. */
function triedAt(setting: Setting, now: unknown): readonly unknown[] {
	const { kind, min, max, step = 1, common, start, options = [] } = setting;
	if (kind === "switch") return [false, true];
	if (kind === "choice") return options.length <= 5 ? options.map(({ id }) => id) : [];
	if (kind !== "number" || min === undefined || max === undefined) return [];
	const even = [0, 1, 2, 3, 4].map((n) => {
		const at = min + Math.round(((max - min) * n) / 4 / step) * step;
		return Number(Math.min(max, at).toFixed(9));
	});
	const all = [...(common ?? even), start, now].filter((one): one is number => typeof one === "number");
	return [...new Set(all)].sort((a, b) => a - b);
}
/** Where all the lines together take longer than this, only the one of the setting in hand is worked out. */
const SLOW = 1000;
function useTried(props: {
	readonly effect: Effect | undefined;
	readonly listed: readonly Setting[];
	readonly typing: string | undefined;
	readonly values: Told;
	readonly held: Held;
	readonly fetch: Fetch;
}): Readonly<Record<string, Tried>> {
	const { effect, listed, typing, values, held, fetch } = props;
	const [got, setGot] = useState<Readonly<Record<string, Tried>>>({});
	const [slow, setSlow] = useState(false);
	const some = slow ? listed.filter(({ id }) => id === typing) : listed;
	const points = Object.fromEntries(
		some.flatMap((setting) => {
			const at = triedAt(setting, standing(setting, values));
			return at.length > 1 ? [[setting.id, at]] : [];
		}),
	);
	const args = Object.fromEntries(
		Object.entries(effect?.args ?? {}).map(([name, value]) => [
			name,
			typeof value === "string" && value.startsWith("$") ? (held[value.slice(1)] ?? null) : value,
		]),
	);
	const question = effect && Object.keys(points).length > 0 ? JSON.stringify([args, points]) : undefined;
	// biome-ignore lint/correctness/useExhaustiveDependencies: `fetch` is a new function per render; what is asked is what counts
	useEffect(() => {
		if (!effect || !question) return;
		let live = true;
		const timer = setTimeout(async () => {
			const began = performance.now();
			// A key that can't say what a setting does leaves its line out. The cards say what is wrong with the setting itself.
			const { value } = await fetch(effect.arc, effect.key, { ...args, try: points }).catch(() => ({ value: null }));
			if (!live) return;
			if (performance.now() - began > SLOW) setSlow(true);
			const said = (value ?? {}) as unknown as Readonly<Record<string, readonly (number | null)[]>>;
			setGot((was) => ({
				...was,
				...Object.fromEntries(
					Object.entries(points).flatMap(([id, at]) =>
						Array.isArray(said[id]) && said[id].length === at.length ? [[id, { at, figures: said[id] }]] : [],
					),
				),
			}));
		}, 150);
		return () => {
			live = false;
			clearTimeout(timer);
		};
	}, [question]);
	return effect ? got : {};
}

/** What a figure would be across a setting's values, small. A dot is a value to take; the full one is in use. */
function Line(props: {
	readonly setting: Setting;
	readonly effect: Effect;
	readonly tried: Tried;
	readonly now: unknown;
	readonly onPick: (value: unknown) => void;
}): ReactNode {
	const { setting, effect, tried, now, onPick } = props;
	const known = tried.figures.filter((one): one is number => typeof one === "number");
	if (known.length === 0) return null;
	const [low, high] = [Math.min(...known), Math.max(...known)];
	const said = (one: number) => show(one as Json, { ...(effect.digits !== undefined && { digits: effect.digits }) });
	if (said(low) === said(high)) return <span className={css.none}>No change</span>;
	const numbers = tried.at.every((one) => typeof one === "number");
	const [first, last] = [Number(tried.at[0]), Number(tried.at.at(-1))];
	const across = (i: number) =>
		numbers ? ((Number(tried.at[i]) - first) / (last - first || 1)) * 100 : ((i + 0.5) / tried.at.length) * 100;
	const down = (one: number) => 100 - ((one - low) / (high - low)) * 100;
	const dots = tried.at.flatMap((at, i) => {
		const figure = tried.figures[i];
		return typeof figure === "number" ? [{ at, figure, x: across(i), y: down(figure) }] : [];
	});
	return (
		<span className={css.effect}>
			<span className={css.line}>
				{numbers && (
					<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
						<polyline points={dots.map(({ x, y }) => `${x},${y}`).join(" ")} />
					</svg>
				)}
				{dots.map(({ at, figure, x, y }) => {
					const words = `${saying(setting, at)}: ${effect.label} ${said(figure)}${effect.unit ? ` ${effect.unit}` : ""}`;
					return (
						<button
							key={String(at)}
							type="button"
							aria-label={words}
							title={words}
							aria-pressed={at === now}
							style={{ insetInlineStart: `${x}%`, insetBlockStart: `${y}%` }}
							onClick={() => onPick(at)}
						/>
					);
				})}
			</span>
			<small title={effect.label}>
				{said(low)} to {said(high)}
				{effect.unit && ` ${effect.unit}`}
				<br />
				{effect.label}
			</small>
		</span>
	);
}
