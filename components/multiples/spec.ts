import { obj, str } from "@earendil-works/pi-schema";
import type { MultiplesProps } from "../../ui/tiles.tsx";
import { component, type Given, measure, rows } from "../spec.ts";

export default component<Omit<MultiplesProps, Given>>()({
	data: rows,
	options: obj({
		series: str({ minLength: 1, description: "The column that makes a small chart of its own" }),
		value: measure,
	}),

	room: () => "listed",
	named: ({ series, value }) => ({ columns: [series, value.id], numbers: [value.id] }),
	misset({ options: { series }, set }) {
		const other = set.find((column) => column !== series);
		return other && `sets: a press is on a whole small chart, so it can set ${series}, not ${other}`;
	},
});
