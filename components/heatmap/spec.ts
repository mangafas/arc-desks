import { arr, bool, obj, opt, str } from "@earendil-works/pi-schema";
import type { HeatmapProps } from "../../ui/heat.tsx";
import { component, type Given, id, measure, rows } from "../spec.ts";

export default component<Omit<HeatmapProps, Given>>()({
	data: rows,
	options: obj({
		row: id,
		column: id,
		value: measure,
		order: opt(obj({ rows: opt(arr(str())), columns: opt(arr(str())) })),
		diverging: opt(bool({ description: "Two colours, either side of zero" })),
	}),

	room: () => "listed",
	named: ({ row, column, value }) => ({ columns: [row, column, value.id], numbers: [value.id] }),
	once: ({ row, column }) => ({ what: "cell", of: (one) => `${one[row]}, ${one[column]}` }),
});
