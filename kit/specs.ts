// What a page may say: the one description. The board checks a page with it before drawing, `check` tells an agent the same
// words, and `shape` hands it out as JSON Schema. What each component takes is in its own folder, in components/.
import { arr, bool, int, map, num, obj, opt, type Static, str, union, unknown } from "@earendil-works/pi-schema";
import { NAMES } from "../components/index.ts";
import { help, one } from "../components/spec.ts";

export const TileSchema = obj({
	title: str({ minLength: 1 }),
	note: opt(str({ description: "One short line: the unit, the date, or what pressing does" })),
	help,
	component: one(NAMES),
	about: opt(
		str({
			minLength: 1,
			description: 'For send and reply: the id of what it is about, or "$request" for what another tile set',
		}),
	),
	live: opt(
		bool({ description: "Asks again when a run or a reply changes. A tile that asks the arc `work` always does" }),
	),
	ask: opt(
		obj({
			arc: str({ minLength: 1 }),
			key: str({ minLength: 1 }),
			args: opt(map(unknown(), { description: 'A value "$ward" is whatever a tile set as ward; null before that' })),
		}),
	),
	data: opt(unknown({ description: "The answer itself, in place of ask. For examples only" })),
	options: opt(map(unknown(), { description: "The component's own: ask kit.<component> for shape" })),
	sets: opt(
		map(str(), {
			description:
				'Pressing something sets these for the page: { "ward": "<column of the pressed row>" }. For levers and settings, the id of one',
		}),
	),
	opens: opt(
		str({
			minLength: 1,
			description: "The id of a tab. Pressing something here opens it, with what this tile sets already set",
		}),
	),
	opensPage: opt(
		str({
			minLength: 1,
			description:
				"The id of another page, or <arc>/<key> for a key that answers with one. Pressing something here opens it, with what this tile sets already set there",
		}),
	),
	empty: opt(
		str({
			minLength: 1,
			description: "Said in place of an answer with nothing in it: what to do, or what that means",
		}),
	),
	size: opt(
		one(["short", "tall", "high"], {
			description:
				"Its height, for what is drawn as one picture: 280, 380 or 540 pixels. A list is as tall as its rows",
		}),
	),
	wide: opt(bool({ description: "The whole width, not half" })),
	area: opt(str({ minLength: 1, description: "Its place in the page's layout: a name in areas" })),
	bare: opt(bool({ description: "No frame, title or note around it. The title is still read out" })),
});
const layout = opt(
	obj({
		columns: str({ minLength: 1, description: "A width for each column, as in CSS: 280px 1fr" }),
		rows: opt(str({ minLength: 1, description: "A height for each row, as in CSS. As tall as needed if left out" })),
		areas: arr(str({ minLength: 1 }), {
			minItems: 1,
			description: "One text per row, a name per column. A name repeated is one area. A dot is empty",
		}),
		gap: opt(
			num({ minimum: 0, description: "Pixels between tiles, and around them in a full page. 0 lets them touch" }),
		),
	}),
);
const head = {
	origin: opt(
		obj(
			{ item: str({ minLength: 1 }), version: int({ minimum: 1 }), page: int({ minimum: 0 }) },
			{ description: "The world library release this page came from" },
		),
	),
	title: str({ minLength: 1, description: 'For the page of one thing, "$ward" is the name of what is open' }),
	note: opt(str({ description: "Where the data is from and how old it is. Say so if it is made up" })),
	full: opt(bool({ description: "The page is the whole window: no trail or pins around it" })),
	arrange: opt(
		bool({
			description:
				"Readers can hide, move and widen its tiles, in a panel at the right. A full page with settings always has it",
		}),
	),
	takes: opt(
		arr(str({ minLength: 1 }), {
			description: 'What another page may set here, by a tile that `opensPage` this one: ["ward"] for "$ward"',
		}),
	),
	layout,
};
const tabNote = union(
	[str({ minLength: 1 }), obj({ arc: str({ minLength: 1 }), key: str({ minLength: 1 }), args: opt(map(unknown())) })],
	{
		description:
			"How much is in it, in a few words: 26 types of data. Or an ask that answers with those words. With a note on any, the tabs are wide, equal and numbered",
	},
);
const tab = {
	id: str({ minLength: 1, description: "What a tile's `opens` calls it" }),
	title: str({ minLength: 1, description: "What a reader sees: a word or two" }),
	note: opt(tabNote),
	layout,
};
/** A page without its tiles, which are checked one by one: a mistake in one leaves the others standing. */
export const PageHead = obj(head);
export const TabHead = obj(tab);
export const PageSchema = obj({
	...head,
	tiles: opt(arr(TileSchema, { description: "All of the page. With tabs, what stays above them whichever is open" })),
	tabs: opt(arr(obj({ ...tab, tiles: arr(TileSchema, { minItems: 1 }) }), { minItems: 1 })),
});
export type Tile = Static<typeof TileSchema>;
export type Page = Static<typeof PageSchema>;
export type TabNote = Static<typeof tabNote>;
