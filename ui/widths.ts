import { show } from "./format.ts";
import type { Column } from "./group.ts";
import type { Row } from "./types.ts";

/** What a column's header says. */
export const heading = (column: Column) => (column.unit ? `${column.label} · ${column.unit}` : column.label);

const LETTER = 7.2; // about a character's width in a cell; figures are a little wider than text
const PAD = 22;
const SORT = 20;

/** Beside a cell's text where columns stand close. */
export const CLOSE = 6;
/** Pixels each column needs for what it holds. `two` lets its header take two lines, for where there is little room. `close` leaves less air between them, for where there is less still. */
export function widths(
	columns: readonly Column[],
	rows: readonly Row[],
	two = false,
	groupBy: readonly string[] = [],
	close = false,
): Map<string, number> {
	const some = rows.slice(0, 300);
	return new Map(
		columns.map((column, i) => {
			const words = heading(column).split(" ");
			const whole = heading(column).length;
			const longest = Math.max(...words.map((word) => word.length));
			const head = two ? Math.max(longest, Math.ceil(whole * 0.55)) : whole;
			const said = Math.max(0, ...some.map((row) => show(row[column.id], column).length));
			// The first also holds the groups' names, each with a fold and a count, and stands in under them.
			const group = i > 0 ? 0 : Math.max(0, ...some.flatMap((row) => groupBy.map((id) => show(row[id]).length)));
			const inset = i > 0 || groupBy.length === 0 ? 0 : groupBy.length * 16 + 18;
			const under = group > 0 ? group * LETTER * 1.1 + 50 + inset : 0;
			const need =
				Math.max(
					head * LETTER + (close ? SORT / 2 : SORT),
					said * LETTER + inset + (column.kind === "tag" ? 12 : 0),
					under,
				) + (close ? 2 * CLOSE + 2 : PAD);
			return [column.id, Math.round(Math.min(two ? 220 : 340, Math.max(52, need)))];
		}),
	);
}
