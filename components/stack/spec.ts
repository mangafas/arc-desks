import { arr, num, obj, opt, str } from "@earendil-works/pi-schema";
import type { StackProps } from "../../ui/bars.tsx";
import { below, component, type Given, measure, rows } from "../spec.ts";

export default component<Omit<StackProps, Given> & { readonly at: string; readonly part: string }>()({
	data: rows,
	options: obj({
		at: str({ minLength: 1, description: "The column that names a bar" }),
		part: str({ minLength: 1, description: "The column that names a part of it. Four parts at most" }),
		value: measure,
		across: opt(str({ description: "What the bars are, in a word, such as Year" })),
		references: opt(arr(obj({ at: num(), label: str() }))),
	}),

	room: () => "short",
	named: ({ at, part, value }) => ({ columns: [at, part, value.id], numbers: [value.id] }),
	once: ({ at, part }) => ({ what: "part", of: (row) => `${row[at]}, ${row[part]}` }),
	misset({ options: { at }, set }) {
		const other = set.find((column) => column !== at);
		return other && `sets: a press is on a whole bar, so it can set ${at}, not ${other}`;
	},
	untrue(rows, { part, value }) {
		const odd = below(rows, value.id);
		if (odd) return `${value.id}: ${odd[value.id]} is below zero, and can’t be a part of a whole. Use a bar chart`;
		const parts = new Set(rows.map((row) => String(row[part]))).size;
		return parts > 4 ? `${parts} parts, and four can be told apart. Put the small ones together` : undefined;
	},
});
