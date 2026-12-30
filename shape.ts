// What an answer looks like, read off its shape alone: its rows, which columns name a row and which measure it.
export type Row = Record<string, unknown>;
export type Next = Readonly<Record<string, readonly string[]>>;

export const isRow = (value: unknown): value is Row =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const DAY = /^\d{4}-\d{2}-\d{2}/;

export type Shape = {
	readonly rows: readonly Row[];
	/** Every column with a value: arcs first, then days, texts and numbers, each in the answer's order. */
	readonly columns: readonly string[];
	/** The column whose arcs a row opens. */
	readonly arc: string | undefined;
	/** The column that names a row on an axis. */
	readonly label: string | undefined;
	/** The numeric columns a chart can show. */
	readonly metrics: readonly string[];
};

export function shapeOf(rows: readonly Row[], next: Next): Shape {
	const values = (column: string) => rows.map((row) => row[column]).filter((v) => v !== null && v !== undefined);
	// A column with nothing in any row is left out.
	const all = [...new Set(rows.flatMap((row) => Object.keys(row)))].filter((column) => values(column).length > 0);
	const every = (column: string, test: (v: unknown) => boolean) => {
		return values(column).every(test);
	};
	const arc = all.find((c) => every(c, (v) => typeof v === "string" && Object.hasOwn(next, v)));
	const day = all.find((c) => every(c, (v) => typeof v === "string" && DAY.test(v)));
	const numeric = all.filter((c) => every(c, (v) => typeof v === "number"));
	// 1, 2, 3, ...: a row's number, not a measure of it.
	const count = rows.length > 1 ? numeric.find((c) => rows.every((row, i) => row[c] === i + 1)) : undefined;
	const metrics = numeric.filter((c) => c !== count);
	const rank = (c: string) => (c === arc ? 0 : c === count || c === day ? 1 : numeric.includes(c) ? 3 : 2);
	const columns = all.map((c, i) => [rank(c), i, c] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	return { rows, columns: columns.map(([, , c]) => c), arc, label: day ?? count ?? arc, metrics };
}

/** Rows as an axis reads them: a list told newest first runs the other way, so time goes left to right. */
export function forAxis({ rows, label }: Shape): readonly Row[] {
	if (label === undefined) return rows;
	const falling = rows.every((row, i) => i === 0 || String(rows[i - 1]![label]) >= String(row[label]));
	return falling && typeof rows[0]?.[label] === "string" ? rows.toReversed() : rows;
}

/** A row's name, short enough for a tick: `week.2026-W51` is W51, `2026-12-20` is 12-20. */
export function tick(value: unknown): string {
	return String(value)
		.replace(/^[a-z]+\./i, "")
		.replace(/^\d{4}-/, "")
		.slice(0, 8);
}

/** The axis's top: a round number at or above `max`. */
export function roundTop(max: number): number {
	if (max <= 0) return 1;
	const unit = 10 ** Math.floor(Math.log10(max));
	return [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n >= max) ?? max;
}

export const number = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: 1 });
