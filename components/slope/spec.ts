import { arr, num, obj, str } from "@earendil-works/pi-schema";
import type { SlopeProps } from "../../ui/slope.tsx";
import { component, format, type Given, pair } from "../spec.ts";

export default component<Omit<SlopeProps, Given>, SlopeProps["rows"]>()({
	data: arr(obj({ id: str(), label: str({ minLength: 1 }), from: num(), to: num() }, { open: true }), {
		description: "One object per name, with its number at both ends",
	}),
	options: obj({ ends: pair("What the two ends are called"), value: obj(format) }),

	room: () => "short",
	still: () => "slope",
	untrue: (rows) => (rows.length > 15 ? `${rows.length} lines, and fifteen can be named. Use a grid` : undefined),
});
