import { arr, bool, obj, opt, str } from "@earendil-works/pi-schema";
import type { Cell, CellsProps } from "../../ui/cells.tsx";
import { byState, component, type Given, states } from "../spec.ts";

export default component<Omit<CellsProps, Given | "cells">, readonly Cell[]>()({
	data: arr(
		obj(
			{
				id: str(),
				group: str({ description: "The line it stands in" }),
				kind: str({ description: "What it is. Those of one kind stand together" }),
				state: str(),
				label: str(),
				head: opt(bool({ description: "The row for the whole line. Its note is said at the end of it" })),
				note: opt(str()),
			},
			{ open: true },
		),
		{ description: "One object per member, and one with head for each line" },
	),
	options: obj({ states }),

	room: () => "listed",
	named: () => ({ columns: ["group"] }),
	worded: byState,
});
