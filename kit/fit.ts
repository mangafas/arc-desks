// Whether a tile can be drawn, in words an author can act on. Used by the board and by `check`, so both say the same.
import { checkValue, type Schema } from "@earendil-works/pi-roam/v1";
import { COMPONENTS, NAMES } from "../components/index.ts";
import { type Component, has, isMoment, type Row, type Way } from "../components/spec.ts";
import { type Page, PageHead, TabHead, type Tile, TileSchema } from "./specs.ts";

/** What a tile's component says of itself. */
export const specOf = (tile: Tile): Component => COMPONENTS[tile.component] as unknown as Component;
/** A tile's options, for what its own component says about them. It is asked only once they have been checked. */
const optionsOf = (tile: Tile) => (tile.options ?? {}) as never;
type Values = Readonly<Record<string, unknown>>;
/** What is wrong with a value, its place first: `options.colour: unknown field`. */
const wrongWith = (schema: Schema, value: unknown, what: string): string[] => {
	const wrong = checkValue(schema, value);
	if (wrong === undefined) return [];
	const [, path = "", message] = /^(\S*): (.*)$/s.exec(wrong) ?? [];
	return [`${[what, ...path.split("/")].filter(Boolean).join(".") || "tile"}: ${message}`];
};

/** An answer that is a page. Loose on purpose: a page with a mistake in it is still one, and says so. */
export const isPage = (value: unknown): value is Page =>
	typeof value === "object" &&
	value !== null &&
	typeof (value as Page).title === "string" &&
	(Array.isArray((value as Page).tiles) || Array.isArray((value as Page).tabs));

type Tab = NonNullable<Page["tabs"]>[number];
/** Tiles that are laid out together: the page's own, or one tab's. `from` is the place of the first among all of them. */
export type Part = {
	readonly tab?: Tab;
	readonly layout?: Page["layout"];
	readonly tiles: readonly Tile[];
	readonly from: number;
};
/** The page's own part first, then one for each tab. */
export function partsOf(page: Page): readonly [Part, ...Part[]] {
	const own: Part = { layout: page.layout, tiles: page.tiles ?? [], from: 0 };
	let from = own.tiles.length;
	const tabs = (page.tabs ?? []).map((tab): Part => {
		const tiles = Array.isArray(tab?.tiles) ? tab.tiles : [];
		from += tiles.length;
		return { tab, layout: tab?.layout, tiles, from: from - tiles.length };
	});
	return [own, ...tabs];
}

const PARAM = /^\$(\w+)$/;
const params = (tile: Tile) =>
	[...Object.values(tile.ask?.args ?? {}), tile.about].flatMap((v) =>
		typeof v === "string" ? (PARAM.exec(v)?.[1] ?? []) : [],
	);

/** An ask's args with what the page holds put in; what nothing set yet is null. */
export const filled = (tile: Tile, held: Values): Record<string, unknown> =>
	Object.fromEntries(
		Object.entries(tile.ask?.args ?? {}).map(([name, v]) => {
			const param = typeof v === "string" ? PARAM.exec(v)?.[1] : undefined;
			return [name, param === undefined ? v : (held[param] ?? null)];
		}),
	);

/** What a tile is about, with what the page holds put in. */
export function aboutOf(tile: Tile, held: Values): string | null {
	const name = PARAM.exec(tile.about ?? "")?.[1];
	const value = name === undefined ? tile.about : held[name];
	return value === null || value === undefined ? null : String(value);
}

/** A page's title with the name of what is open in it. */
export const titleOf = (page: Page, held: Values, called: Readonly<Record<string, string>>): string =>
	String(page.title)
		.replace(/\$(\w+)/g, (_, name: string) => called[name] ?? String(held[name] ?? ""))
		.trim() || String(page.title).replace(/\$(\w+)/g, (_, name: string) => spoken(name));
/** A name as an author writes it, as a reader reads it: `riskGroup` is Risk group. */
export const spoken = (name: string) => {
	const words = name
		.replace(/([a-z\d])([A-Z])/g, "$1 $2")
		.replaceAll("_", " ")
		.toLowerCase();
	return words.charAt(0).toUpperCase() + words.slice(1);
};
/** What the names on a page are called: as its filters say, else as they are written. */
export const labelsOf = (page: Page): Readonly<Record<string, string>> =>
	Object.fromEntries(
		partsOf(page).flatMap(({ tiles }) =>
			tiles.flatMap((tile) =>
				Object.entries(tile?.sets ?? {}).flatMap(([name, column]) => {
					const { filters } = (tile.options ?? {}) as { filters?: readonly { id: string; label: string }[] };
					const label = Array.isArray(filters) ? filters.find((one) => one.id === column)?.label : undefined;
					return label ? [[name, label]] : [];
				}),
			),
		),
	);

/** The names something can set on a page: its own tiles, or a press on another page. */
const settable = (page: Page): ReadonlySet<string> =>
	new Set([
		...(Array.isArray(page.takes) ? page.takes : []),
		...partsOf(page).flatMap(({ tiles }) => tiles.flatMap((tile) => Object.keys(tile?.sets ?? {}))),
	]);

/** Where a page is: a file `pages/<page>.json`, or `<arc>/<key>` for a key that answers with one. */
export function pageAt(page: string): { readonly arc: string; readonly key: string } {
	const [arc = page, key = "page"] = page.split("/");
	return { arc, key };
}

/** What is wrong with a tile’s way to another page. `there` is what that page answered. */
export function linkProblem(tile: Tile, there: unknown): string | undefined {
	if (tile.opensPage === undefined) return undefined;
	return lost("opensPage", tile.opensPage, tile.sets ?? {}, there);
}
function lost(where: string, page: string, sets: Readonly<Record<string, string>>, there: unknown): string | undefined {
	if (!isPage(there)) return `${where}: there is no page "${page}"`;
	const can = settable(there);
	const names = Object.keys(sets).filter((name) => !can.has(name));
	return names.length > 0
		? `${where}: "${page}" can’t be given ${names.join(", ")}. Put it in that page’s takes`
		: undefined;
}
/** The columns whose names are links, and where each leads. */
export const linksOf = (tile: Tile): readonly Way[] => specOf(tile).links?.(optionsOf(tile)) ?? [];
/** What is wrong with a column's way to another page. */
export const columnProblem = ({ where, opens }: Way, there: unknown) => lost(where, opens.page, opens.sets, there);

/** Whether an answer has nothing in it, so that a tile’s own `empty` is said in its place. */
export function nothing(tile: Tile, value: unknown): boolean {
	if (value === null || value === undefined || value === "") return true;
	const { writes, whole, pressed } = specOf(tile);
	if (writes) return false;
	if (whole && pressed) return pressable(tile, value).length === 0;
	return Array.isArray(value) && value.length === 0;
}

/** What is wrong with a page itself, before anything is asked. `tile` is its place in all of them, from 0; none for the page. */
export function pageProblems(value: unknown): { tile?: number; problem: string }[] {
	const { tiles: _, tabs, ...head } = (value ?? {}) as Page;
	const wrong: { tile?: number; problem: string }[] = wrongWith(PageHead, head, "page").map((problem) => ({
		problem,
	}));
	if (!isPage(value)) return [...wrong, { problem: "page: needs a title and a list of tiles, or of tabs" }];
	const parts = partsOf(value);
	const tiles = parts.flatMap((part) => part.tiles);
	if (!tabs && tiles.length === 0) wrong.push({ problem: "page.tiles: there are none" });
	const ids = (tabs ?? []).map((tab) => tab?.id);
	if (tabs?.length === 0) wrong.push({ problem: "page.tabs: there are none" });
	for (const { tab, tiles } of parts.slice(1)) {
		const { tiles: _, ...said } = tab ?? ({} as Tab);
		const where = `tabs.${said.id ?? "?"}`;
		wrong.push(...wrongWith(TabHead, said, where).map((problem) => ({ problem })));
		if (tiles.length === 0) wrong.push({ problem: `${where}.tiles: there are none` });
	}
	const twice = ids.find((id, i) => ids.indexOf(id) < i);
	if (twice !== undefined) wrong.push({ problem: `page.tabs: more than one is called "${twice}"` });
	if (wrong.length === 0) wrong.push(...parts.flatMap(misplaced));
	const set = settable(value);
	for (const [, name] of String(value.title).matchAll(/\$(\w+)/g))
		if (!set.has(name!)) wrong.push({ problem: `page.title: nothing sets "${name}", and takes doesn’t name it` });
	tiles.forEach((tile, i) => {
		const problems = tileProblems(tile);
		if (problems.length === 0 && tile.opens !== undefined && !ids.includes(tile.opens))
			problems.push(
				`opens: there is no tab "${tile.opens}". ${ids.length ? `There are ${ids.join(", ")}` : "The page has none"}`,
			);
		wrong.push(...problems.map((problem) => ({ tile: i, problem })));
		if (problems.length > 0) return;
		for (const name of params(tile))
			if (!set.has(name))
				wrong.push({ tile: i, problem: `ask.args: no tile sets "${name}", and the page’s takes doesn’t name it` });
	});
	return wrong;
}

const TRACK = /^(\d*\.?\d+(px|fr|rem|em|ch|%|vw|vh)|auto|min-content|max-content|minmax\([^()]+\))$/;
const tracks = (said: string) => said.trim().split(/\s+(?![^(]*\))/);

/** What CSS would drop without a word: a layout that is no rectangle, or a tile with no place in it. */
function misplaced({ tab, layout, tiles, from }: Part): { tile?: number; problem: string }[] {
	const whose = tab ? "tab" : "page";
	if (!layout) {
		const lost = tiles.findIndex((tile) => tile?.area !== undefined);
		return lost < 0 ? [] : [{ tile: from + lost, problem: `area: the ${whose} has no layout` }];
	}
	const areas = layout.areas.map((row) => row.trim().split(/\s+/));
	const columns = tracks(layout.columns);
	const rows = layout.rows === undefined ? undefined : tracks(layout.rows);
	const say = (problem: string) => [{ problem: `${tab ? `tabs.${tab.id}` : "page"}.layout.${problem}` }];
	const odd = [...columns, ...(rows ?? [])].find((track) => !TRACK.test(track));
	if (odd)
		return say(`${columns.includes(odd) ? "columns" : "rows"}: "${odd}" is no size, such as 280px, 1fr or auto`);
	const uneven = areas.find((row) => row.length !== columns.length);
	if (uneven) return say(`areas: "${uneven.join(" ")}" has ${uneven.length} names for ${columns.length} columns`);
	if (rows && rows.length !== areas.length)
		return say(`rows: ${rows.length} heights for ${areas.length} rows of areas`);
	const names = [...new Set(areas.flat())].filter((name) => !/^\.+$/.test(name));
	for (const name of names) {
		if (!/^[A-Za-z][\w-]*$/.test(name)) return say(`areas: "${name}" is no name`);
		const at = areas.flatMap((row, y) => row.flatMap((n, x) => (n === name ? [{ x, y }] : [])));
		const [xs, ys] = [at.map((c) => c.x), at.map((c) => c.y)];
		const size = (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1);
		if (size !== at.length) return say(`areas: "${name}" is not one rectangle`);
	}
	return tiles.flatMap((tile, i) => {
		// On a page that has the window it stands beside the others, so it needs no place among them.
		if (tile?.area === undefined && tile && Object.hasOwn(COMPONENTS, tile.component) && specOf(tile).beside)
			return [];
		if (tile?.area === undefined)
			return [{ tile: from + i, problem: `area: the ${whose} has a layout, with ${names.join(", ")}` }];
		if (!names.includes(tile.area))
			return [
				{
					tile: from + i,
					problem: `area: there is no "${tile.area}" in the layout. There are ${names.join(", ")}`,
				},
			];
		const first = tiles.findIndex((other) => other?.area === tile.area);
		return first < i
			? [{ tile: from + i, problem: `area: "${tile.area}" is taken by "${tiles[first]!.title}"` }]
			: [];
	});
}

/** The page a tile leads to as a whole: nothing in it sets anything, so its title is the link too. */
export const titleLeads = (tile: Tile): string | undefined =>
	tile.sets || tile.bare || specOf(tile).waits ? undefined : tile.opensPage;

function tileProblems(tile: Tile): string[] {
	if (!tile || !Object.hasOwn(COMPONENTS, tile.component))
		return [`component: there is no "${tile?.component}". There are ${NAMES.join(", ")}`];
	const spec = specOf(tile);
	const wrong = wrongWith(TileSchema, tile, "");
	if (wrong.length > 0) return wrong;
	if (tile.ask?.key === "publishDesk") return ["ask: publishDesk cannot be a data source"];
	if (tile.ask?.arc === "kit" && ["present", "saveSetup"].includes(tile.ask.key))
		return [`ask: ${tile.ask.key} cannot be a data source`];
	if (tile.ask?.key === "saveDesk") return ["ask: saveDesk cannot be a data source"];
	if ((tile.ask === undefined) === (tile.data === undefined)) return ["tile: needs either ask or data"];
	const options = wrongWith(spec.options, tile.options ?? {}, "options");
	if (options.length > 0) return options;
	const still = spec.still?.(optionsOf(tile));
	const leads = tile.opens ? "opens" : tile.opensPage ? "opensPage" : undefined;
	if ((tile.sets || leads) && !titleLeads(tile) && still)
		return [`${tile.sets ? "sets" : leads}: nothing in a ${still} can be pressed`];
	if (tile.opens && tile.opensPage) return ["opensPage: a press leads to one place, and this tile has opens too"];
	const set = Object.values(tile.sets ?? {});
	if (tile.about !== undefined && !spec.about) {
		const those = NAMES.filter((name) => (COMPONENTS[name] as unknown as Component).about);
		return [`about: is for ${those.join(" and ")}. A ${tile.component} is steered by ask.args`];
	}
	if (spec.turned) {
		if (set.length === 0) return [`sets: ${tile.component} is there to set something, and this sets nothing`];
		if (leads)
			return [
				`${leads}: ${tile.component} is turned, not pressed, so it can’t open a ${tile.opens ? "tab" : "page"}`,
			];
	}
	const own = spec.misset?.({
		options: optionsOf(tile),
		set,
		leads,
		asks: tile.ask !== undefined,
		about: tile.about,
	});
	return own ? [own] : [];
}

const named = (tile: Tile) => specOf(tile).named?.(optionsOf(tile)) ?? { columns: [] };

/** What a reader calls the thing they pressed: the value itself where the tile shows it, else the row's name. */
export function calledBy(tile: Tile, row: Row, column: string): string {
	const { columns, hidden = [], title } = named(tile);
	const seen = columns.filter((c) => !hidden.includes(c));
	const name = row.name ?? row.title ?? row.label ?? (title === undefined ? undefined : row[title]);
	return String(seen.includes(column) ? row[column] : (name ?? row[column]));
}

/** What can be pressed: the rows of an answer, or what its component says. */
export function pressable(tile: Tile, value: unknown): readonly Row[] {
	const { pressed, whole } = specOf(tile);
	if (pressed) return pressed((whole ? value : (value ?? [])) as never);
	return whole ? [] : ((value as Row[] | null | undefined) ?? []);
}

/** Two rows for one place on the screen: one would hide the other, or a press would find the wrong one. */
function repeated(tile: Tile, rows: readonly Row[]): string | undefined {
	const again = (names: readonly string[]) => {
		const seen = new Set<string>();
		return names.find((name) => seen.size === seen.add(name).size);
	};
	const once = specOf(tile).once?.(optionsOf(tile));
	const place = once && again(rows.map((row) => once.of(row)));
	if (once && place !== undefined)
		return `more than one row for the ${once.what} "${place}"${once.hint ? `. ${once.hint}` : ""}`;
	const id = again(rows.filter((row) => row.id !== undefined).map((row) => String(row.id)));
	return id === undefined ? undefined : `more than one row with the id "${id}"`;
}

/** A state its options have no word for. */
function unworded(tile: Tile, rows: readonly Row[]): string | undefined {
	const words = specOf(tile).worded?.(optionsOf(tile));
	const odd =
		words && rows.find((row) => has(row, words.column) && !words.states.some((s) => s.id === row[words.column]));
	return odd && words
		? `${words.column}: "${odd[words.column]}" is not in options.states${words.states.length ? `, which has ${words.states.map((s) => s.id).join(", ")}` : ""}`
		: undefined;
}

/** What keeps an answer from being drawn as the tile says. */
export function fits(tile: Tile, value: unknown): string[] {
	const spec = specOf(tile);
	const list =
		spec.none !== undefined ? (value ?? spec.none) : spec.whole ? (value === "" ? null : value) : (value ?? []);
	const wrong = wrongWith(spec.data, list, "answer");
	if (wrong.length > 0) return [`${tile.component} can’t draw this answer. ${wrong[0]}`];
	const pressed = pressable(tile, list);
	if (pressed.length === 0) return [];
	const rows = spec.whole ? pressed : (list as readonly Row[]);
	const there = [...new Set(rows.flatMap((row) => Object.keys(row)))];
	const { columns, numbers = [], moments = [] } = named(tile);
	const set = Object.values(tile.sets ?? {});
	// What a press gives is not always a row: its own component says then what can be set.
	const missing = [...new Set([...columns, ...(rows === pressed ? set : [])])].filter((c) => !there.includes(c));
	if (missing.length > 0) return [`the answer has no column ${missing.join(", ")}. It has ${there.join(", ")}`];
	const text = numbers.filter((c) => rows.some((row) => has(row, c) && typeof row[c] !== "number"));
	if (text.length > 0) return [`${[...new Set(text)].join(", ")} must hold numbers`];
	for (const { id, kind, scale } of moments) {
		const as = kind === "time" ? "time" : kind === "date" || scale === "date" ? "date" : undefined;
		const odd = as && rows.find((row) => has(row, id) && !isMoment(as, row[id]));
		if (odd)
			return [
				`${id}: "${odd[id]}" is no ${as}, which is written ${as === "date" ? "2026-10-14" : "2026-10-14T16:50"}`,
			];
	}
	const needs = numbers.length === 0 ? [] : (spec.needs?.(optionsOf(tile)) ?? numbers);
	if (!rows.some((row) => needs.every((name) => has(row, name))))
		return [`no row has a value for ${needs.join(" and ")}`];
	const lie =
		repeated(tile, rows) ?? unworded(tile, rows) ?? spec.untrue?.(rows, optionsOf(tile), { value: list, set });
	return lie ? [lie] : [];
}
