import { arr, map, num, obj, opt, str } from "@earendil-works/pi-schema";
import type { LeversProps } from "../../ui/controls.tsx";
import { component, format, type Given, label, starts, unknownOf } from "../spec.ts";

export default component<Omit<LeversProps, Given | "levers" | "values" | "onChange">, LeversProps["levers"]>()({
	data: arr(
		obj(
			{
				id: str({ minLength: 1 }),
				label: str({ minLength: 1 }),
				min: num(),
				max: num(),
				step: opt(num({ exclusiveMinimum: 0, description: "1 if left out" })),
				start: num({ description: "Where it stands when nobody has touched it" }),
				...format,
			},
			{ open: true },
		),
		{ description: "One object per lever" },
	),
	options: obj({
		presets: opt(
			arr(obj({ label, values: map(num(), { description: "By the id of a lever" }) }), {
				description: "Settings to jump to",
			}),
		),
	}),

	turned: "worked",
	pressed: starts,
	untrue(rows, { presets }, { set }) {
		const wrong = rows.find((row) => {
			const { min, max, start } = row as { min: number; max: number; start: number };
			return min >= max || start < min || start > max;
		});
		return wrong
			? `"${wrong.label}": min, start and max are not in that order`
			: unknownOf("lever", rows, set, presets);
	},
});
