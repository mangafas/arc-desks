import { arr, obj, opt, str } from "@earendil-works/pi-schema";
import type { StepsProps } from "../../ui/work.tsx";
import { byState, component, type Given, states } from "../spec.ts";

export default component<Omit<StepsProps, Given | "steps">, StepsProps["steps"]>()({
	data: arr(
		obj(
			{
				id: str(),
				label: str({ minLength: 1 }),
				state: str(),
				note: opt(str()),
				from: opt(str({ description: "Small print: who, or when" })),
			},
			{ open: true },
		),
		{ description: "One object per step, in order" },
	),
	options: obj({ states }),

	still: () => "steps",
	worded: byState,
});
