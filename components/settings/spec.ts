import { arr, int, map, num, obj, opt, str, unknown } from "@earendil-works/pi-schema";
import type { Effect } from "../../panel.tsx";
import type { SettingsProps } from "../../ui/controls.tsx";
import { component, type Given, help, isMoment, label, one, starts, unknownOf } from "../spec.ts";

type One = SettingsProps["settings"][number];
/** What is wrong with where a setting starts, or with what it can be. */
function wrongStart({ kind, start = null, min, max, options = [], from, to, common }: One): string | undefined {
	if (common && kind !== "number") return "common is for a number";
	if (common?.some((one) => one < (min ?? one) || one > (max ?? one))) return "common has a value outside min and max";
	switch (kind) {
		case "number":
			if (min === undefined || max === undefined || min >= max) return "a number needs a min below a max";
			return start !== null && !(typeof start === "number" && start >= min && start <= max)
				? "start is no number between min and max"
				: undefined;
		case "choice":
			return options.some((option) => option.id === start) ? undefined : "start is not the id of one of its options";
		case "text":
			return start === null || typeof start === "string" ? undefined : "start is no text";
		case "switch":
			return typeof start === "boolean" ? undefined : "start is not true or false";
		default:
			return [start, from, to].some((day) => day !== null && day !== undefined && !isMoment("date", day))
				? "a date is written 2026-10-14"
				: undefined;
	}
}

export default component<
	Omit<SettingsProps, Given | "settings" | "values" | "onChange"> & { readonly effect?: Effect },
	SettingsProps["settings"]
>()({
	data: arr(
		obj({
			id: str({ minLength: 1 }),
			label: str({ minLength: 1 }),
			kind: one(["number", "choice", "date", "switch", "text"]),
			start: opt(
				unknown({
					description:
						"What holds when nobody has touched it. Left out or null, for a number or a date: the key decides, and `hint` says how",
				}),
			),
			hint: opt(str({ minLength: 1, description: "What an empty number or date means: own, newest" })),
			help,
			min: opt(num({ description: "A number needs min and max" })),
			max: opt(num()),
			step: opt(num({ exclusiveMinimum: 0, description: "1 if left out" })),
			scale: opt(
				num({ description: "What a reader sees is this many times the value: 100 for a share in percent" }),
			),
			unit: opt(str()),
			digits: opt(int({ minimum: 0, description: "Decimals of what a reader sees" })),
			from: opt(str({ description: "The first date that can be chosen" })),
			to: opt(str({ description: "The last one" })),
			options: opt(
				arr(obj({ id: str(), label: str({ minLength: 1 }) }), {
					minItems: 1,
					description: "What a choice offers",
				}),
			),
			category: opt(
				str({
					minLength: 1,
					description: "The settings it belongs with, by a name people know. An entry in the panel",
				}),
			),
			common: opt(arr(num(), { maxItems: 6, description: "Values people often take, for a number" })),
		}),
		{ description: "One object per setting" },
	),
	options: obj({
		presets: opt(
			arr(obj({ label, values: map(unknown(), { description: "By the id of a setting" }) }), {
				description: "Named sets of values. What one leaves out goes back to its start",
			}),
		),
		effect: opt(
			obj(
				{
					label,
					arc: str({ minLength: 1 }),
					key: str({ minLength: 1 }),
					args: opt(map(unknown(), { description: 'As in a tile\'s ask: "$lead" is what the page holds' })),
					unit: opt(str()),
					digits: opt(int({ minimum: 0 })),
				},
				{
					description:
						'A figure that each setting is tried on, drawn as a small line under it. The key is also given `try`, { "<setting>": [values] }, and answers { "<setting>": [the figure at each] }',
				},
			),
		),
	}),

	turned: "worked",
	beside: true,
	pressed: starts,
	untrue(rows, { presets }, { set }) {
		for (const row of rows as unknown as SettingsProps["settings"]) {
			const wrong = wrongStart(row);
			if (wrong) return `"${row.id}": ${wrong}`;
		}
		return unknownOf("setting", rows, set, presets);
	},
});
