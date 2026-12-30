import { arr, num, obj, opt, str } from "@earendil-works/pi-schema";
import type { TraceProps } from "../../ui/spans.tsx";
import { byState, component, type Given, has, loop, states } from "../spec.ts";

export default component<Omit<TraceProps, Given | "spans">, TraceProps["spans"]>()({
	data: arr(
		obj(
			{
				id: str(),
				parent: opt(str({ description: "The id of the step it is inside of" })),
				title: str(),
				kind: str({ description: "What sort of step, in a word" }),
				from: num({ minimum: 0, description: "Seconds from the start" }),
				to: num({ minimum: 0 }),
				state: opt(str()),
				note: opt(str({ description: "A few words beside how long it took" })),
				input: opt(str({ description: "What went into it" })),
				output: opt(str({ description: "What came out" })),
			},
			{ open: true },
		),
		{ description: "One object per step, each under the one it is inside of" },
	),
	options: obj({ states: opt(states) }),

	room: () => "listed",
	still: () => "trace",
	worded: byState,
	untrue(rows) {
		const wrong = rows.find((row) => Number(row.to) < Number(row.from));
		if (wrong) return `"${wrong.title}" ends before it starts`;
		const ids = new Set(rows.map((row) => row.id));
		const lost = rows.find((row) => has(row, "parent") && !ids.has(row.parent));
		if (lost) return `"${lost.title}" is inside of "${lost.parent}", which isn’t there`;
		const inside = rows.filter((row) => has(row, "parent"));
		const round = loop(
			inside.map((row) => ({ from: String(row.id), to: String(row.parent) })),
			inside.map((row) => String(row.id)),
		);
		return round && `"${round}" is inside of itself`;
	},
});
