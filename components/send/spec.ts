import { arr, obj, opt, str, unsafe } from "@earendil-works/pi-schema";
import { component, one } from "../spec.ts";

export default component()({
	data: unsafe<{ readonly title?: string; readonly text?: string; readonly kind?: "once" | "lasting" } | null>({
		type: ["object", "null"],
		properties: {
			title: { type: "string" },
			text: { type: "string" },
			kind: { enum: ["once", "lasting"] },
		},
		description: "What stands in the box to begin with, such as the request that was pressed. null for an empty one",
	}),
	options: obj({
		kinds: opt(
			arr(one(["once", "lasting"]), {
				minItems: 1,
				description: "once answers and ends, lasting is a conversation. Both if left out, and the sender picks",
			}),
		),
		arc: opt(str({ minLength: 1, description: "What a one-off run asks. The kit’s own agent if left out" })),
		key: opt(str({ minLength: 1 })),
		hint: opt(str({ description: "Said in the empty box" })),
	}),

	whole: true,
	writes: true,
	about: true,
	misset({ options: { arc, key }, set, leads }) {
		const other = set.find((column) => !["id", "session"].includes(column));
		if (other) return `sets: what was sent has an id and a session, not ${other}`;
		if (leads) return `${leads}: a box to write in is not pressed. Let the list of runs open it`;
		return (arc === undefined) === (key === undefined) ? undefined : "options: arc and key go together";
	},
});
