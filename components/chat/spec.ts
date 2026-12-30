import { arr, obj, str } from "@earendil-works/pi-schema";
import { component, one } from "../spec.ts";

export default component()({
	data: arr(
		obj(
			{
				id: str(),
				kind: one(["once", "lasting"]),
				state: str(),
				text: str(),
				by: str(),
				at: str(),
			},
			{ open: true },
		),
		{ description: "Runs as `work workRuns` answers them. The first one is shown" },
	),
	options: obj({}),

	room: () => "held",
	still: () => "chat",
	tells: true,
});
