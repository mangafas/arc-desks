import { arr, num, obj, opt, str } from "@earendil-works/pi-schema";
import type { FlowProps } from "../../ui/flow.tsx";
import { layers } from "../../ui/layers.ts";
import { component, format, type Given, loop } from "../spec.ts";

const stops = (bands: readonly { readonly from: string; readonly to: string }[]) => [
	...new Set(bands.flatMap((band) => [band.from, band.to])),
];

export default component<Omit<FlowProps, Given>, FlowProps["links"]>()({
	data: arr(
		obj(
			{ from: str({ minLength: 1 }), to: str({ minLength: 1 }), value: num({ exclusiveMinimum: 0 }) },
			{ open: true },
		),
		{ description: "One object per band. What is named in `to` can be a `from` further on" },
	),
	options: obj({
		value: obj(format),
		stages: opt(arr(str(), { description: "A heading for each column, from left to right" })),
	}),

	room: () => "tall",
	// A press is on one end of a band.
	pressed: (bands) => stops(bands).map((name) => ({ id: name, name })),
	once: () => ({ what: "band", of: (row) => `${row.from} to ${row.to}` }),
	misset({ set }) {
		const other = set.find((column) => column !== "name");
		return other && `sets: a press is on one end of a band, so it can set "name", not ${other}`;
	},
	untrue(_, { stages }, { value }) {
		const bands = value as FlowProps["links"];
		const names = stops(bands);
		const round = loop(bands, names);
		if (round) return `"${round}" flows back into itself, which can’t be drawn`;
		const columns = Math.max(...layers(names, bands).values()) + 1;
		return stages && stages.length !== columns
			? `options.stages: ${stages.length} headings for ${columns} columns`
			: undefined;
	},
});
