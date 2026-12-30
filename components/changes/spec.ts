import { arr, obj, opt, str, unknown } from "@earendil-works/pi-schema";
import type { Change, ChangesProps } from "../../ui/changes.tsx";
import { component, format, type Given } from "../spec.ts";

export default component<Omit<ChangesProps, Given>, readonly Omit<Change, "before" | "after">[]>()({
	data: arr(
		obj(
			{
				id: str(),
				kind: str({ description: "What sort of change, in a word of your own" }),
				title: str({ minLength: 1 }),
				field: opt(str({ description: "What about it is different" })),
				before: opt(unknown({ description: "null when there was nothing" })),
				after: opt(unknown({ description: "null when nothing is left" })),
				group: opt(str({ description: "The heading it stands under" })),
				note: opt(str()),
				unit: format.unit,
				digits: format.digits,
				signed: format.signed,
			},
			{ open: true },
		),
		{ description: "One object per change, in order" },
	),
	options: obj({}),

	room: () => "listed",
});
