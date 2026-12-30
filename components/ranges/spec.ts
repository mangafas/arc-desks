import { arr, bool, num, obj, opt, str } from "@earendil-works/pi-schema";
import type { RangesProps } from "../../ui/spread.tsx";
import { component, format, type Given, label } from "../spec.ts";

export default component<Omit<RangesProps, Given>, RangesProps["items"]>()({
	data: arr(
		obj(
			{
				id: str(),
				label: str({ minLength: 1 }),
				low: num(),
				high: num(),
				value: opt(num({ description: "A dot within it, such as the middle" })),
			},
			{ open: true },
		),
		{ description: "One object per name" },
	),
	options: obj({
		value: obj({ label, ...format }),
		bars: opt(bool({ description: "Bars out from zero either way, in place of a line with a dot" })),
	}),

	untrue(rows) {
		const wrong = rows.find((row) => {
			const { low, high, value } = row as { low: number; high: number; value?: number };
			return low > high || (value !== undefined && (value < low || value > high));
		});
		return wrong && `"${wrong.label}": low, value and high are not in that order`;
	},
});
