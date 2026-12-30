import { arr, obj, opt, str } from "@earendil-works/pi-schema";
import type { CompareProps } from "../../ui/compare.tsx";
import { component, format, type Given, id, label, one } from "../spec.ts";

export default component<Omit<CompareProps, Given | "options" | "values">>()({
	data: arr(obj({ id: str(), label: str({ minLength: 1 }), note: opt(str()) }, { open: true }), {
		description: "One object per option, with a column for each criterion",
	}),
	options: obj({
		criteria: arr(
			obj({
				id,
				label,
				better: opt(one(["low", "high"], { description: "Which end is best. Without it, it is only shown" })),
				...format,
			}),
			{ minItems: 1 },
		),
	}),

	named: ({ criteria }) => ({
		columns: criteria.map((c) => c.id),
		moments: criteria,
		numbers: criteria.filter((c) => c.better || c.kind === "number").map((c) => c.id),
	}),
});
