import { obj, opt, str } from "@earendil-works/pi-schema";
import type { MembersProps } from "../../ui/members.tsx";
import { below, component, format, type Given, id, type Linked, label, linked, measure, rows } from "../spec.ts";

export default component<Omit<MembersProps, Given | "onGroup"> & { readonly opens?: Linked }>()({
	data: rows,
	options: obj({
		name: str({ minLength: 1, description: "The column that names a member" }),
		group: str({ minLength: 1, description: "The column that puts members on one line" }),
		size: measure,
		filled: opt(
			obj({ id, label, ...format }, { description: "A second measure: the part of each member that is filled" }),
		),
		rest: opt(str({ minLength: 1, description: "What the part that is not filled is called" })),
		limit: opt(
			str({
				minLength: 1,
				description: "The column with the group's limit: the same in each of its rows, or null",
			}),
		),
		mark: opt(
			obj({ id, label }, { description: "A column with a few words on what is odd about a member, or null" }),
		),
		opens: opt(obj(linked, { description: "Each group's name is a link to the page of that group" })),
	}),

	room: () => "listed",
	named({ name, group, size, filled, limit, mark }) {
		const measures = [size.id, ...(filled ? [filled.id] : [])];
		// A limit and a mark may be null in every row.
		const more = [...(limit ? [limit] : []), ...(mark ? [mark.id] : [])];
		return { columns: [name, group, ...measures, ...more], numbers: measures };
	},
	links: ({ group, opens }) => (opens ? [{ column: group, opens, where: "options.opens" }] : []),
	untrue(rows, { group, size, filled, limit }) {
		const odd = below(rows, size.id);
		if (odd) return `${size.id}: ${odd[size.id]} is below zero, and can’t be a length. Use a bar chart`;
		const past = filled && rows.find((row) => Number(row[filled.id]) > Number(row[size.id]));
		if (past)
			return `${filled.id}: ${past[filled.id]} is more than the ${past[size.id]} of ${size.id} it is a part of`;
		const word = limit && rows.find((row) => typeof (row[limit] ?? 0) !== "number");
		if (word) return `${limit}: "${word[limit]}" is no number`;
		const limits = new Map<unknown, unknown>();
		const two =
			limit &&
			rows.find((row) =>
				limits.has(row[group]) ? limits.get(row[group]) !== row[limit] : void limits.set(row[group], row[limit]),
			);
		return two ? `${limit}: ${two[group]} has more than one. Say the same in each of its rows` : undefined;
	},
});
