import { arr, bool, num, obj, opt, str } from "@earendil-works/pi-schema";
import type { StagesProps } from "../../ui/work.tsx";
import { component, format, type Given } from "../spec.ts";

export default component<Omit<StagesProps, Given | "cards" | "onMove">, StagesProps["cards"]>()({
	data: arr(
		obj(
			{
				id: str(),
				stage: str({ description: "One of the stages in the options" }),
				title: str({ minLength: 1 }),
				note: opt(str()),
				value: opt(num()),
				from: opt(str({ description: "Small print: whose it is, or since when" })),
				blocked: opt(str({ description: "Why it can’t go on, in red" })),
				...format,
			},
			{ open: true },
		),
		{ description: "One object per card" },
	),
	options: obj({
		movable: opt(bool({ description: "Allow temporary card moves on screen. No changes are saved." })),
		stages: arr(str({ minLength: 1 }), { minItems: 1, description: "All of them, in order" }),
	}),

	room: () => "listed",
	untrue(rows, { stages }) {
		const lost = rows.find((row) => !stages.includes(String(row.stage)));
		return lost && `"${lost.title}" is in the stage "${lost.stage}", which is not in options.stages`;
	},
});
