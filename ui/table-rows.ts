// What a reader asks of one table: which rows, in which order, how many of them. A key answers it from where the rows
// are, and small tables that come whole are answered here, so both mean the same.
import type { Column, Sort } from "./group.ts";
import { compare } from "./group.ts";
import type { Json, Row } from "./types.ts";

export type TableColumn = Omit<Column, "opens" | "total" | "hidden" | "width"> & {
	/** Only some may read it. The name stays, and every value says Restricted. */
	readonly restricted?: boolean;
};
/** What stands in `column` is found in the column `to` of another table. */
export type TableLink = { readonly column: string; readonly table: string; readonly to: string };
export type Table = {
	readonly id: string;
	readonly label: string;
	readonly rows: number;
	readonly columns: readonly TableColumn[];
	/** The heading it stands under in the list. */
	readonly group?: string;
	/** What sort of data it is: the id of one of the marks. */
	readonly mark?: string;
	readonly help?: string;
	readonly sort?: Sort;
	readonly links?: readonly TableLink[];
	/** All its rows, where they are few. Then nothing more is asked. */
	readonly data?: readonly Row[];
};
/** One condition: exactly this, has these letters in it, or from and to, both included. */
export type Where = {
	readonly column: string;
	readonly is?: Json;
	readonly has?: string;
	readonly from?: string | number;
	readonly to?: string | number;
};
export type Query = {
	readonly table: string;
	readonly where: readonly Where[];
	/** Asks for the values of this column and how many rows each has, not for rows. */
	readonly group?: string;
	readonly sort?: Sort;
	readonly offset: number;
	readonly limit: number;
};
export type Answered = {
	/** All rows that meet the conditions, not only those sent. */
	readonly total: number;
	readonly rows?: readonly Row[];
	/** The largest first. */
	readonly groups?: readonly { readonly value: Json; readonly rows: number }[];
	/** How many groups there are in all. */
	readonly of?: number;
};

export const PAGE = 100;
/** Rows asked for at once while a file is made. */
export const BATCH = 5000;

const none = (value: Json | undefined) => value === null || value === undefined;
const meets = (row: Row, { column, is, has, from, to }: Where): boolean => {
	const value = row[column];
	if (is !== undefined && (is === null ? !none(value) : value !== is)) return false;
	if (
		has !== undefined &&
		!String(value ?? "")
			.toLowerCase()
			.includes(has.toLowerCase())
	)
		return false;
	if (from !== undefined && (none(value) || value! < from)) return false;
	return to === undefined || (!none(value) && value! <= to);
};
/** The answer from rows that are all here. */
export function answer(rows: readonly Row[], { where, group, sort, offset, limit }: Query): Answered {
	const found = rows.filter((row) => where.every((one) => meets(row, one)));
	if (group !== undefined) {
		const groups = [...Map.groupBy(found, (row) => row[group] ?? null)]
			.map(([value, some]) => ({ value, rows: some.length }))
			.toSorted((a, b) => b.rows - a.rows || compare(a.value, b.value));
		return { total: found.length, groups: groups.slice(offset, offset + limit), of: groups.length };
	}
	const sorted = sort ? found.toSorted((a, b) => compare(a[sort.column], b[sort.column], sort.desc)) : found;
	return { total: found.length, rows: sorted.slice(offset, offset + limit) };
}

/** What keeps an answer from being shown, in words the author of the key can act on. */
export function wrongRows(table: Table, query: Query, value: unknown): string | undefined {
	const said = value as Partial<Answered> | null;
	const what = `rows of ${table.id}`;
	if (typeof said !== "object" || said === null || typeof said.total !== "number")
		return `${what}: the answer to "rows" needs a total, and ${query.group ? "groups" : "rows"}`;
	if (query.group !== undefined)
		return Array.isArray(said.groups) &&
			typeof said.of === "number" &&
			said.groups.every((g) => typeof g?.rows === "number")
			? undefined
			: `${what}, grouped: needs groups, each with a value and its rows, and in "of" how many there are`;
	if (!Array.isArray(said.rows)) return `${what}: needs rows`;
	if (said.rows.length > query.limit) return `${what}: ${said.rows.length} were sent, and ${query.limit} asked for`;
	const [row] = said.rows;
	const lost = row && table.columns.find((c) => !c.restricted && !(c.id in row));
	return lost ? `${what}: there is no column ${lost.id}. They have ${Object.keys(row).join(", ")}` : undefined;
}

const name = (id: string) => (/^[a-z_]\w*$/i.test(id) ? id : `"${id.replaceAll('"', '""')}"`);
const literal = (value: Json) =>
	typeof value === "number"
		? String(value)
		: typeof value === "boolean"
			? value
				? "1"
				: "0"
			: `'${String(value).replaceAll("'", "''")}'`;
/** The same question in SQL, for who wants to ask it elsewhere. */
export function sqlOf({ table, where, group, sort }: Query, columns?: readonly string[]): string {
	const conditions = where.flatMap(({ column, is, has, from, to }) => {
		const c = name(column);
		return [
			...(is === undefined ? [] : [is === null ? `${c} is null` : `${c} = ${literal(is)}`]),
			...(has === undefined ? [] : [`instr(lower(${c}), ${literal(has.toLowerCase())}) > 0`]),
			...(from === undefined ? [] : [`${c} >= ${literal(from)}`]),
			...(to === undefined ? [] : [`${c} <= ${literal(to)}`]),
		];
	});
	const what = group ? `${name(group)}, count(*)` : (columns?.map(name).join(", ") ?? "*");
	return [
		`select ${what} from ${name(table)}`,
		...(conditions.length > 0 ? [`where ${conditions.join("\n  and ")}`] : []),
		...(group
			? [`group by ${name(group)}`, "order by count(*) desc"]
			: sort
				? [`order by ${name(sort.column)}${sort.desc ? " desc" : ""} nulls last`]
				: []),
	].join("\n");
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const two = (n: number) => String(n).padStart(2, "0");
/** What is typed over a column of dates: 2026, 2026-12, 2026-12-24, Dec 2026 or 24 Dec 2026. The end takes in all of it. */
function dateOf(text: string, end: boolean, time: boolean): string | undefined {
	const words = /^(?:(\d{1,2})\s+)?([a-z]{3})[a-z]*\s+(\d{4})$/i.exec(text);
	const month = words ? MONTHS.indexOf(words[2]!.toLowerCase()) + 1 : 0;
	const said = words
		? month > 0 && `${words[3]}-${two(month)}${words[1] ? `-${words[1].padStart(2, "0")}` : ""}`
		: /^\d{4}(-\d\d(-\d\d)?)?$/.test(text) && text;
	if (!said) return undefined;
	const [y, m, d] = said.split("-").map(Number);
	const month1 = m ?? (end ? 12 : 1);
	const last = new Date(Date.UTC(y!, month1, 0)).getUTCDate();
	const day = d ?? (end ? last : 1);
	if (month1 < 1 || month1 > 12 || day < 1 || day > last) return undefined;
	return `${y}-${two(month1)}-${two(day)}${end && time ? "T23:59:59" : ""}`;
}
export type Typed = { readonly a?: string; readonly b?: string };
const ranged = ({ kind }: TableColumn) => kind === "number" || kind === "date" || kind === "time";
export { ranged };
/** One bound as it is typed. `null` is something that can't be read. */
export function bound(column: TableColumn, text: string | undefined, end: boolean): string | number | null | undefined {
	const said = text?.trim();
	if (!said) return undefined;
	if (column.kind !== "number") return dateOf(said, end, column.kind === "time") ?? null;
	const n = Number(said.replaceAll(",", "").replace("−", "-"));
	return Number.isFinite(n) ? n : null;
}
/** The conditions typed over the columns. What can't be read counts for nothing, and its box says so. */
export function conditions(columns: readonly TableColumn[], typed: Readonly<Record<string, Typed>>): Where[] {
	return columns.flatMap((column): Where[] => {
		const said = typed[column.id];
		if (!said || column.restricted) return [];
		if (!ranged(column)) return said.a?.trim() ? [{ column: column.id, has: said.a.trim() }] : [];
		const [from, to] = [bound(column, said.a, false) ?? undefined, bound(column, said.b, true) ?? undefined];
		if (from === undefined && to === undefined) return [];
		return [{ column: column.id, ...(from !== undefined && { from }), ...(to !== undefined && { to }) }];
	});
}

/** The other tables a row of this one leads to: through its own links, and through those that point here. */
export function relations(tables: readonly Table[], table: Table) {
	const own = (table.links ?? []).map((link) => ({ table: link.table, column: link.to, from: link.column }));
	const back = tables.flatMap((other) =>
		(other.links ?? [])
			.filter((link) => link.table === table.id && other.id !== table.id)
			.map((link) => ({ table: other.id, column: link.column, from: link.to })),
	);
	const seen = new Set<string>();
	return [...own, ...back].filter((one) => {
		const key = `${one.table} ${one.column} ${one.from}`;
		return tables.some((other) => other.id === one.table) && seen.size !== seen.add(key).size;
	});
}
/** The table to open first: the one with most ways to others. */
export const firstOf = (tables: readonly Table[]): Table | undefined =>
	tables
		.map((table) => ({ table, ways: relations(tables, table).length }))
		.reduce<{ table: Table; ways: number } | undefined>((a, b) => (a && a.ways >= b.ways ? a : b), undefined)?.table;

/** Rows as a file that a spreadsheet opens. */
export function csv(
	columns: readonly TableColumn[],
	rows: readonly Row[],
	heading: (column: TableColumn) => string,
): string {
	const cell = (value: Json | undefined) => {
		const text = none(value) ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
		return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
	};
	return [
		columns.map((c) => cell(heading(c))),
		...rows.map((row) => columns.map((c) => (c.restricted ? "Restricted" : cell(row[c.id])))),
	]
		.map((line) => `${line.join(",")}\r\n`)
		.join("");
}
