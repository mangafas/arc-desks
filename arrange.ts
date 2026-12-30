// How a reader arranged the cards of a page: their order, which are hidden, how wide, and which are read as a table. It is
// one short text in the page's address (`.cards`), so that a link shows the page as it was arranged.
import type { Part } from "./kit/fit.ts";
import type { Tile } from "./kit/specs.ts";

export type Placed = {
	/** Its place among all tiles of the page, as they are written. */
	readonly at: number;
	readonly hidden?: boolean | undefined;
	/** As the page says, where this doesn't. */
	readonly wide?: boolean | undefined;
	readonly table?: boolean | undefined;
};
/** `3,-0,1w,2ht`: a minus is hidden, `w` the whole width, `h` half of it, `t` a table. What can't be read is left out. */
export const readCards = (said: string | undefined): readonly Placed[] =>
	(said ?? "").split(",").flatMap((one) => {
		const [, minus, at, width, table] = /^(-?)(\d+)([wh]?)(t?)$/.exec(one) ?? [];
		if (at === undefined) return [];
		return [
			{
				at: Number(at),
				...(minus && { hidden: true }),
				...(width && { wide: width === "w" }),
				...(table && { table: true }),
			},
		];
	});
export const writeCards = (cards: readonly Placed[]): string | undefined =>
	cards
		.map(
			({ at, hidden, wide, table }) =>
				`${hidden ? "-" : ""}${at}${wide === undefined ? "" : wide ? "w" : "h"}${table ? "t" : ""}`,
		)
		.join(",") || undefined;

export type Card = Placed & { readonly tile: Tile };
/** The tiles of a part as they were arranged. What nobody moved stands after them, as it is written. */
export function arranged({ tiles, from }: Part, placed: readonly Placed[], without?: number): readonly Card[] {
	const mine = placed.filter(({ at }) => at >= from && at < from + tiles.length);
	const rest = tiles.flatMap((_, i) => (mine.some(({ at }) => at === from + i) ? [] : [{ at: from + i }]));
	const seen = new Set<number>();
	return [...mine, ...rest].flatMap((one) => {
		if (one.at === without || seen.has(one.at)) return [];
		seen.add(one.at);
		return [{ ...one, tile: tiles[one.at - from]! }];
	});
}
/** Whether this part was arranged at all. As long as it wasn't, it has the page's own layout. */
export const isArranged = ({ tiles, from }: Part, placed: readonly Placed[]) =>
	placed.some(({ at }) => at >= from && at < from + tiles.length);
/** The arrangement with one part of it put another way. A part that is as it was written again is not arranged. */
export function withPart(part: Part, placed: readonly Placed[], cards: readonly Card[]): readonly Placed[] {
	const others = placed.filter(({ at }) => at < part.from || at >= part.from + part.tiles.length);
	const same = cards.every(
		({ at, hidden, wide, table }, i) => !hidden && wide === undefined && !table && (i === 0 || at > cards[i - 1]!.at),
	);
	return same ? others : [...others, ...cards.map(({ tile: _, ...one }) => one)];
}
