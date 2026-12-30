import { arr, obj, opt, str } from "@earendil-works/pi-schema";
import type { LanesProps } from "../../ui/spans.tsx";
import { byState, component, type Given, states } from "../spec.ts";

export default component<Omit<LanesProps, Given>, LanesProps["items"]>()({
	data: arr(
		obj(
			{
				id: str(),
				lane: str({ minLength: 1, description: "The line it stands on" }),
				title: str(),
				start: str({ description: "2026-10-14T16:50. All in one time zone: they are drawn as written" }),
				end: str(),
				state: opt(str()),
			},
			{ open: true },
		),
		{ description: "One object per piece of time" },
	),
	options: obj({ states: opt(states) }),

	named: () => ({ columns: [], moments: ["start", "end"].map((at) => ({ id: at, kind: "time" })) }),
	worded: byState,
	untrue(rows) {
		const wrong = rows.find((row) => String(row.end) < String(row.start));
		return wrong && `"${wrong.title}" ends before it starts`;
	},
});
