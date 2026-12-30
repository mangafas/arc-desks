import { arr, num, obj, opt, str, unsafe } from "@earendil-works/pi-schema";
import type { LimitsProps } from "../../ui/bars.tsx";
import { component, format, type Given } from "../spec.ts";

export default component<Omit<LimitsProps, Given>, LimitsProps["items"]>()({
	data: arr(
		obj(
			{
				id: str(),
				label: str({ minLength: 1 }),
				value: num(),
				limit: num({ exclusiveMinimum: 0 }),
				before: opt(
					unsafe<number | null>({
						type: ["number", "null"],
						description: "What the value was. Marked on the bar when it differs. null when it is not known",
					}),
				),
				near: opt(num({ minimum: 0, maximum: 1, description: "Its own share, in place of the one for all" })),
			},
			{ open: true },
		),
		{ description: "One object per limit" },
	),
	options: obj({
		value: obj(format),
		near: opt(num({ minimum: 0, maximum: 1, description: "The share from which it is close. 0.9 if left out" })),
	}),

	room: () => "listed",
});
