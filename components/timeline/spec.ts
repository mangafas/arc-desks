import { arr, bool, obj, opt, str } from "@earendil-works/pi-schema";
import type { TimelineProps } from "../../ui/timeline.tsx";
import { component, dated, type Given } from "../spec.ts";

export default component<
	Omit<TimelineProps, Given | "events" | "from"> & { readonly today?: string },
	TimelineProps["events"]
>()({
	data: arr(
		obj(
			{
				id: str(),
				date: str({ description: "2026-10-14" }),
				kind: str({ description: "A word or two. Each kind has a line of its own" }),
				title: str(),
				note: opt(str()),
				urgent: opt(bool()),
			},
			{ open: true },
		),
		{ description: "One object per event, in order of date" },
	),
	options: obj({
		today: opt(
			str({
				minLength: 1,
				description:
					"A column with the day the data is from, the same in every row. Marks it, and says how far off each date is",
			}),
		),
	}),

	room: () => "listed",
	named: dated,
});
