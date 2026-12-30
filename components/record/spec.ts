import { arr, obj, opt, str, unknown } from "@earendil-works/pi-schema";
import { component, help, reddened } from "../spec.ts";

export default component()({
	data: arr(
		obj(
			{
				id: str(),
				section: str({ minLength: 1, description: "The heading it stands under" }),
				label: str({ minLength: 1 }),
				value: opt(unknown({ description: "null when it is not known" })),
				help,
				...reddened,
			},
			{ open: true },
		),
		{ description: "One object per fact, in order. Its unit and digits are here, as each has its own" },
	),
	options: obj({}),

	still: () => "record",
});
