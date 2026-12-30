import { arr, obj, opt, str } from "@earendil-works/pi-schema";
import type { MonthProps } from "../../ui/calendar.tsx";
import { component, dated, type Given } from "../spec.ts";

export default component<
	Omit<MonthProps, Given | "events" | "from"> & { readonly today?: string },
	MonthProps["events"]
>()({
	data: arr(
		obj(
			{
				id: str(),
				date: str({ description: "2026-10-14" }),
				kind: str({ description: "A word or two. A reader can leave a kind out" }),
				title: str(),
			},
			{ open: true },
		),
		{ description: "One object per event" },
	),
	options: obj({
		today: opt(
			str({
				minLength: 1,
				description:
					"A column with the day the data is from, the same in every row. Marks it, and opens on its month",
			}),
		),
	}),

	room: () => "listed",
	named: dated,
});
