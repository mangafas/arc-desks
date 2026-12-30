// What a component says about itself, so that the board, `check` and `shape` need no list of cases: what it takes, and what
// can be wrong with it. No drawing is in here, as Arc reads it in a process without a screen.
import {
	arr,
	bool,
	int,
	map,
	obj,
	opt,
	type Schema,
	type Static,
	str,
	unknown,
	unsafe,
} from "@earendil-works/pi-schema";
import type { Status } from "../ui/types.ts";

export type Row = Record<string, unknown>;
/** Where a name leads. */
export type Linked = { readonly page: string; readonly sets: Readonly<Record<string, string>> };
export type Way = { readonly column: string; readonly opens: Linked; readonly where: string };
type Moment = { readonly id: string; readonly kind?: string; readonly scale?: string };
/** The columns a tile's options name. */
export type Named = {
	readonly columns: readonly string[];
	/** Those of them that have to hold numbers. */
	readonly numbers?: readonly string[];
	/** Those that may be dates or times, by what they say of themselves. */
	readonly moments?: readonly Moment[];
	/** Those a reader doesn't see. */
	readonly hidden?: readonly string[];
	/** The one that names a row, where no `name`, `title` or `label` does. */
	readonly title?: string;
};
/** What a tile says around its options. */
export type Around<O> = {
	readonly options: O;
	/** The columns in `sets`. */
	readonly set: readonly string[];
	/** Where a press leads, if anywhere. */
	readonly leads: "opens" | "opensPage" | undefined;
	readonly asks: boolean;
	readonly about: string | undefined;
};
/** `short` and `tall` are drawings of that height, `listed` and none are as high as what is in
 * them. `held` is a window of its own, up to a limit: a chat, and nothing else. */
export type Room = "short" | "tall" | "listed" | "held" | undefined;

export type Component<D extends Schema = Schema, O extends Schema = Schema> = {
	/** The answer it draws. */
	readonly data: D;
	/** What a page can choose. */
	readonly options: O;
	room?(options: Static<O>): Room;

	/** The answer is one thing, not a list of rows. */
	readonly whole?: true;
	/** What stands for no answer, where that is not an empty list. */
	readonly none?: unknown;
	/** What can be pressed, where that is not each row of the answer. Nothing in a whole one, unless it says. */
	pressed?(value: Static<D>): readonly Row[];
	/** What it is called where nothing in it can be pressed. */
	still?(options: Static<O>): string | undefined;
	/** It is turned, not pressed: it `narrows` what others show, or says how they are `worked` out. */
	readonly turned?: "narrows" | "worked";
	/** On a page that has the whole window it stands in a panel at the right (panel.tsx), not among the tiles. */
	readonly beside?: true;
	/** It has a way to show its rows as a table itself, so the panel offers none. */
	readonly tabled?: true;
	/** It asks when it is pressed, not before. */
	readonly waits?: true;
	/** Something to write or press is in it, so it is never empty. */
	readonly writes?: true;
	/** It is about one thing, by `about`. */
	readonly about?: true;
	/** It says itself what it is about, so the tile doesn't. */
	readonly tells?: true;
	/** It stays while it asks again, or what the reader is turning in it would be gone. */
	readonly stays?: true;

	/** More that the drawing asks the same key, once the answer is there: args beside the tile's own, and what is wrong with what comes back. */
	follows?(value: Static<D>): readonly {
		readonly args: Readonly<Record<string, unknown>>;
		wrong(answer: unknown): string | undefined;
	}[];
	named?(options: Static<O>): Named;
	/** The columns one row at least has to have, or nothing is drawn. Its numbers if left out. */
	needs?(options: Static<O>): readonly string[];
	/** The columns whose names are links. */
	links?(options: Static<O>): readonly Way[];
	/** Where rows keep their state, and the words there are for it. */
	worded?(options: Static<O>): { readonly column: string; readonly states: readonly { readonly id: string }[] };
	/** What only one row can have, or one would hide the other. */
	once?(options: Static<O>): { readonly what: string; of(row: Row): string; readonly hint?: string } | undefined;
	/** What is wrong with the tile, before anything is asked. */
	misset?(tile: Around<Static<O>>): string | undefined;
	/** What a drawing would leave out, hide or turn into something other than what the answer says. */
	untrue?(
		rows: readonly Row[],
		options: Static<O>,
		more: { readonly value: unknown; readonly set: readonly string[] },
	): string | undefined;
};

/** What the board gives a component itself, so a page can't. */
export type Given =
	| keyof Status
	| "label"
	| "rows"
	| "items"
	| "nodes"
	| "links"
	| "selected"
	| "onOpen"
	| "onView"
	| "opens";
/** Nothing, when a page can say all that `Takes` has and no more. */
type Agrees<Said, Takes> = Said extends Takes
	? keyof Takes extends keyof Said
		? unknown
		: { readonly "options leave out": Exclude<keyof Takes, keyof Said> }
	: { readonly "options are not what it takes": Takes };
type Fits<Said, Draws> = Said extends Draws ? unknown : { readonly "data is not what it draws": Draws };
/**
 * A component. `Takes` are the props of its drawing that a page chooses, `Draws` the rows it is given as they come: it
 * doesn't compile when the drawing moves away from what is said here.
 */
export const component =
	<Takes = unknown, Draws = unknown>() =>
	<D extends Schema, O extends Schema>(
		said: Component<D, O> & Agrees<Static<O>, Takes> & Fits<Static<D>, Draws>,
	): Component<D, O> =>
		said;

/** One of some words. The app's own `oneOf` is a query's. */
export const one = <const T extends string>(words: readonly T[], more: { readonly description?: string } = {}) =>
	unsafe<T>({ enum: words, ...more });
export const format = {
	kind: opt(
		one(["text", "number", "date", "time", "tag"], {
			description:
				"How a value reads. A measure is number. date is 2026-10-14, time is 2026-10-14T16:50; 16:50 alone is text",
		}),
	),
	unit: opt(str({ description: "Said once, beside the label" })),
	digits: opt(int({ minimum: 0, description: "Decimals. 0 if left out" })),
	signed: opt(bool({ description: "A plus sign on what is above zero" })),
};
/** Where a number below zero is drawn in red. */
export const reddened = {
	...format,
	red: opt(bool({ description: "false: below zero is not red, as where a fall is good. Red if left out" })),
};
export const help = opt(
	str({ minLength: 1, description: "What the name means, or how it is worked out: a tooltip on it" }),
);
export const id = str({ minLength: 1, description: "A column of the answer" });
export const label = str({ minLength: 1, description: "What a reader sees" });
export const measure = obj({ id, label, ...format });
/** Where a name leads. */
export const linked = {
	page: str({ minLength: 1 }),
	sets: map(str(), { description: 'What that page takes: { "ward": "<column of the row>" }' }),
};
export const axis = obj({
	id,
	label,
	scale: opt(one(["number", "date", "category"], { description: "number if left out. For bars, x is a category" })),
	zero: opt(bool({ description: "Starts at zero. Bars always do" })),
	...format,
});
/** Two names, in order. */
export const pair = (description: string) =>
	unsafe<readonly [string, string]>({
		type: "array",
		items: { type: "string", minLength: 1 },
		minItems: 2,
		maxItems: 2,
		description,
	});
export const states = arr(
	obj({
		id: str({ minLength: 1, description: "The word in the answer" }),
		label: opt(str({ minLength: 1, description: "What a reader sees. The word itself if left out" })),
		look: one(["plain", "hollow", "bad", "none"], {
			description: "plain is filled, hollow is outlined, bad is red, none is grey or dashed: nothing there",
		}),
	}),
	{ minItems: 1, description: "Your own words for the states, in order, and how each is drawn" },
);
export const rows = arr(map(unknown()), { description: "One object per row, all with the same columns" });

export const has = (row: Row, name: string) => row[name] !== null && row[name] !== undefined;
/** The first row below zero in a column: no length or area can show it. */
export const below = (rows: readonly Row[], column: string) => rows.find((row) => Number(row[column]) < 0);
/** For what keeps its state in the column `state`. */
export const byState = ({ states: known = [] }: { readonly states?: readonly { readonly id: string }[] }) => ({
	column: "state",
	states: known,
});
/** A thing that comes back to itself, along links that have a direction. */
export const loop = (links: readonly { readonly from: string; readonly to: string }[], ids: readonly string[]) =>
	ids.find((id) => {
		const found = new Set(links.filter((link) => link.from === id).map((link) => link.to));
		for (const at of found) for (const link of links) if (link.from === at) found.add(link.to);
		return found.has(id);
	});
/** All levers or settings at once, each where it starts. */
export const starts = (levers: readonly Row[]): readonly Row[] =>
	levers.length === 0 ? [] : [Object.fromEntries(levers.map((lever) => [lever.id, lever.start ?? null]))];
/** A lever or setting that is named and not there. */
export function unknownOf(
	what: string,
	rows: readonly Row[],
	set: readonly string[],
	presets: readonly { readonly values: Readonly<Record<string, unknown>> }[] = [],
): string | undefined {
	const ids = rows.map((row) => String(row.id));
	const lost = set.find((name) => !ids.includes(name));
	if (lost !== undefined) return `sets: there is no ${what} "${lost}". There are ${ids.join(", ")}`;
	const odd = presets.flatMap((preset) => Object.keys(preset.values)).find((name) => !ids.includes(name));
	return odd === undefined ? undefined : `options.presets: there is no ${what} "${odd}"`;
}
const MOMENT = { date: /^\d{4}-\d\d-\d\d/, time: /^\d{4}-\d\d-\d\dT\d\d:\d\d/ };
export const isMoment = (as: keyof typeof MOMENT, said: unknown) =>
	MOMENT[as].test(String(said)) && !Number.isNaN(Date.parse(String(said)));
/** For what has a date in every row, and may say in a column of its own which day it is. */
export const dated = ({ today }: { readonly today?: string }): Named => ({
	columns: today ? [today] : [],
	moments: [{ id: "date", kind: "date" }, ...(today ? [{ id: today, kind: "date" }] : [])],
});
