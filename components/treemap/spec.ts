import { obj, opt, str } from "@earendil-works/pi-schema";
import type { TreemapProps } from "../../ui/treemap.tsx";
import { below, component, format, type Given, id, label, measure, rows } from "../spec.ts";

export default component<Omit<TreemapProps, Given>>()({
	data: rows,
	options: obj({
		name: str({ minLength: 1, description: "The column that names a box" }),
		group: str({ minLength: 1, description: "The column that puts boxes together" }),
		size: measure,
		tone: opt(
			obj(
				{ id, label, ...format },
				{ description: "A second measure as the shade: blue above zero, red below. All blue if left out" },
			),
		),
	}),

	room: () => "tall",
	named({ name, group, size, tone }) {
		const measures = [size.id, ...(tone ? [tone.id] : [])];
		return { columns: [name, group, ...measures], numbers: measures };
	},
	untrue(rows, { size }) {
		const odd = below(rows, size.id);
		return odd && `${size.id}: ${odd[size.id]} is below zero, and can’t be an area. Use a bar chart`;
	},
});
