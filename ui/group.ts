// Rows as a grid lists them: searched, sorted, and under group rows with subtotals. AG Grid's own grouping needs a
// licence; this is the same thing as data.
import type { Format, Json, Row } from "./types.ts";

export type Column = Format & {
	readonly id: string;
	readonly label: string;
	/** What the name means: a tooltip on it. */
	readonly help?: string;
	/** Each name in it leads somewhere: a link, where the table is given `onLink`. */
	readonly opens?: unknown;
	/** Added up in group rows and the total row. Only for measures that share one unit. */
	readonly total?: boolean;
	readonly hidden?: boolean;
	readonly width?: number;
};
export type Sort = { readonly column: string; readonly desc?: boolean };
export type Line = {
	readonly key: string;
	readonly level: number;
	/** A record's row, or a group's subtotals under the same column ids. */
	readonly row: Row;
	readonly group?: { readonly label: string; readonly count: number; readonly open: boolean };
};

const missing = (value: Json | undefined) => value === null || value === undefined || value === "";

/** Orders two values; what is missing comes last whichever way the column runs. */
export function compare(a: Json | undefined, b: Json | undefined, desc = false): number {
	if (missing(a) || missing(b)) return Number(missing(a)) - Number(missing(b));
	const order =
		typeof a === "number" && typeof b === "number"
			? a - b
			: String(a).localeCompare(String(b), "en", { numeric: true, sensitivity: "base" });
	return desc ? -order : order;
}

export function totals(rows: readonly Row[], columns: readonly Column[]): Row {
	return Object.fromEntries(
		columns
			.filter((column) => column.total)
			.map(({ id }) => {
				const values = rows.map((row) => row[id]).filter((v) => typeof v === "number");
				return [id, values.length === 0 ? null : values.reduce((sum, v) => sum + v, 0)];
			}),
	);
}

export function search(rows: readonly Row[], columns: readonly Column[], text: string): readonly Row[] {
	const words = text.toLowerCase().split(/\s+/).filter(Boolean);
	if (words.length === 0) return rows;
	return rows.filter((row) => {
		const all = columns.map(({ id }) => (missing(row[id]) ? "" : String(row[id]).toLowerCase())).join("\n");
		return words.every((word) => all.includes(word));
	});
}

type Listing = {
	readonly groupBy?: readonly string[];
	readonly sort?: Sort | undefined;
	/** The keys of the groups that are folded. */
	readonly closed?: ReadonlySet<string>;
};

/** Whether a level says nothing new: every row lacks it, or all repeat the name they are already under. */
const idle = (rows: readonly Row[], by: string, above: string | undefined) =>
	above !== undefined &&
	(rows.every((row) => missing(row[by])) || rows.every((row) => !missing(row[by]) && String(row[by]) === above));

/** The lines to show. A level that would only repeat the one above is left out there. Groups follow the sorted column when it has a total, else their names. */
export function lines(
	rows: readonly Row[],
	columns: readonly Column[],
	{ groupBy = [], sort, closed = new Set() }: Listing,
	path: readonly string[] = [],
): Line[] {
	const [by, ...rest] = groupBy;
	if (by === undefined) {
		const sorted = sort ? rows.toSorted((a, b) => compare(a[sort.column], b[sort.column], sort.desc)) : rows;
		return sorted.map((row) => ({ key: `row:${row.id}`, level: path.length, row }));
	}
	if (idle(rows, by, path.at(-1))) return lines(rows, columns, { groupBy: rest, sort, closed }, path);
	const summed = columns.some((c) => c.id === sort?.column && c.total);
	return [...Map.groupBy(rows, (row) => (missing(row[by]) ? "None" : String(row[by])))]
		.map(([label, inside]) => ({ label, inside, sums: totals(inside, columns) }))
		.sort(
			(a, b) =>
				(sort && summed ? compare(a.sums[sort.column], b.sums[sort.column], sort.desc) : 0) ||
				// The rows without a name come last, as a missing value does.
				compare(a.inside[0]?.[by], b.inside[0]?.[by], sort?.column === by && sort.desc),
		)
		.flatMap(({ label, inside, sums }) => {
			const here = [...path, label];
			const key = `group:${JSON.stringify(here)}`;
			const open = !closed.has(key);
			const line: Line = { key, level: path.length, row: sums, group: { label, count: inside.length, open } };
			return open ? [line, ...lines(inside, columns, { groupBy: rest, sort, closed }, here)] : [line];
		});
}
