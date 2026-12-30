import { arr, bool, num, obj, opt, str } from "@earendil-works/pi-schema";
import type { BridgeProps } from "../../ui/bars.tsx";
import { component, format, type Given } from "../spec.ts";

export default component<Omit<BridgeProps, Given | "steps">, BridgeProps["steps"]>()({
	data: arr(
		obj(
			{
				id: str(),
				label: str({ minLength: 1 }),
				value: num(),
				total: opt(bool({ description: "Stands on the axis. The rest are changes" })),
			},
			{ open: true },
		),
		{ description: "In order: a total, the changes, the total they come to" },
	),
	options: obj({ value: obj(format) }),

	room: () => "short",
	still: () => "bridge",
	untrue(rows) {
		let level = 0;
		for (const [i, row] of rows.entries()) {
			const value = Number(row.value);
			const sum = level + value;
			if (row.total && i > 0 && Math.abs(value - level) > 1e-6 * Math.max(1, Math.abs(value)))
				return `"${row.label}" is ${value}, but what comes before it adds up to ${Number(level.toFixed(6))}`;
			level = row.total ? value : sum;
			if (level < 0)
				return `it goes below zero at "${row.label}", which can’t be drawn. Use a bar chart of the changes`;
		}
		return undefined;
	},
});
