import { arr, bool, int, map, obj, opt, str, unknown, unsafe } from "@earendil-works/pi-schema";
import { firstOf, type Table, wrongRows } from "../../ui/table-rows.ts";
import type { TablesProps } from "../../ui/tables.tsx";
import type { Json } from "../../ui/types.ts";
import { component, format, type Given, help, id, label } from "../spec.ts";

/** How many tables `check` asks a row of. */
const TRIED = 30;
export default component<Omit<TablesProps, Given | "tables" | "load" | "open" | "onTable">, readonly Table[]>()({
	data: arr(
		obj(
			{
				id: str({ minLength: 1, description: "What the table is called where it lives. It is in the SQL" }),
				label,
				rows: int({ minimum: 0, description: "How many rows it has" }),
				columns: arr(
					obj({
						id,
						label,
						help,
						restricted: opt(bool({ description: "Only some may read it. Leave its values out of the answer" })),
						...format,
					}),
					{ minItems: 1, description: "In order: as many as fit are shown, so the ones that matter come first" },
				),
				group: opt(str({ minLength: 1, description: "The heading it stands under" })),
				mark: opt(str({ minLength: 1, description: "The id of one of options.marks" })),
				help,
				sort: opt(obj({ column: str(), desc: opt(bool()) }, { description: "How it starts: the newest first" })),
				links: opt(
					arr(obj({ column: str(), table: str(), to: str() }), {
						description: "What is in `column` is found in the column `to` of `table`",
					}),
				),
				data: opt(
					arr(map(unsafe<Json>(unknown())), {
						description: "All its rows, where they are few. Nothing more is asked then",
					}),
				),
			},
			{ open: true },
		),
		{ description: "Every table. Rows are asked for a page at a time, by the arg `rows` of the same key" },
	),
	options: obj({
		marks: opt(
			arr(obj({ id: str(), label }), {
				minItems: 1,
				maxItems: 4,
				description: "What a table's square means: green, blue, purple and grey, in this order",
			}),
		),
	}),

	room: () => "listed",
	tabled: true,
	follows(tables) {
		const asked: readonly Table[] = tables.filter((table) => !table.data);
		const first = firstOf(tables as readonly Table[]);
		const one = (table: Table) => ({ table: table.id, where: [], offset: 0, limit: 1 });
		const by = first?.columns.find((column) => !column.restricted);
		return [
			...asked.slice(0, TRIED).map((table) => ({ table, query: one(table) })),
			...(first && by && asked.includes(first)
				? [
						{ table: first, query: { ...one(first), group: by.id } },
						{ table: first, query: { ...one(first), sort: { column: by.id, desc: true } } },
						// A name no table has: what is wrong with it is that nothing is found, not that it fails.
						{ table: first, query: { ...one(first), where: [{ column: by.id, is: "\u0000" }] } },
					]
				: []),
		].map(({ table, query }) => ({ args: { rows: query }, wrong: (value) => wrongRows(table, query, value) }));
	},
	untrue(_, { marks = [] }, { value }) {
		const tables = value as readonly Table[];
		for (const { id, columns, sort, links = [], mark, data } of tables) {
			const names = columns.map((column) => column.id);
			const twice = names.find((name, i) => names.indexOf(name) < i);
			if (twice !== undefined) return `${id}: two columns are called ${twice}`;
			if (sort && !names.includes(sort.column)) return `${id}: it is sorted by ${sort.column}, which it hasn’t`;
			if (mark !== undefined && !marks.some((one) => one.id === mark))
				return `${id}: its mark ${mark} is not in options.marks`;
			for (const { column, table, to } of links) {
				const other = tables.find((one) => one.id === table);
				if (!names.includes(column) || !other?.columns.some((one) => one.id === to))
					return `${id}: a link goes from ${column} to ${table}.${to}, and one of them isn’t there`;
			}
			const hidden = columns.find((column) => column.restricted && data?.some((row) => row[column.id] != null));
			if (hidden) return `${id}: ${hidden.id} is restricted, and its values are in the answer`;
		}
		return undefined;
	},
});
