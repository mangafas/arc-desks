import { arr, num, obj, opt, str } from "@earendil-works/pi-schema";
import type { DistributionProps } from "../../ui/spread.tsx";
import { component, type Given, measure, rows } from "../spec.ts";

export default component<Omit<DistributionProps, Given | "values">>()({
	data: rows,
	options: obj({
		value: measure,
		each: opt(str({ description: "What one row is, in one word, such as plant" })),
		cut: opt(
			num({ minimum: 0.01, maximum: 0.99, description: "The share under the line at first. 0.5 if left out" }),
		),
		cuts: opt(arr(num({ minimum: 0.01, maximum: 0.99 }), { description: "Shares to jump to" })),
	}),

	room: () => "short",
	still: () => "distribution",
	named: ({ value }) => ({ columns: [value.id], numbers: [value.id] }),
});
