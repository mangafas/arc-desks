import { arr, bool, obj, opt, str, unknown, unsafe } from "@earendil-works/pi-schema";
import type { Figure, FiguresProps } from "../../ui/figures.tsx";
import { component, type Given, help, one, reddened } from "../spec.ts";

export default component<Omit<FiguresProps, Given>, readonly Omit<Figure, "value">[]>()({
	data: arr(
		obj(
			{
				id: str(),
				label: str({ minLength: 1 }),
				value: opt(unknown({ description: "A number or a few words. null when it is not known" })),
				note: opt(str({ description: "A few words beside it, such as what it was before" })),
				help,
				trail: opt(
					arr(unsafe<number | null>({ type: ["number", "null"] }), {
						description: "What it was, the oldest first and this one last: a small line under it",
					}),
				),
				flag: opt(bool({ description: "Out of line: it is orange" })),
				...reddened,
			},
			{ open: true },
		),
		{ description: "One object per number. Its unit and digits are here, as each has its own" },
	),
	options: obj({
		boxes: opt(
			one(["plain", "steps"], {
				description:
					"Each in a box of its own, all as wide. steps has an arrow from one to the next. Give it bare and wide",
			}),
		),
	}),
});
