import { arr, bool, int, obj, opt, str, unsafe } from "@earendil-works/pi-schema";
import type { ChartProps } from "../../ui/chart.tsx";
import type { WindowedProps } from "../../ui/window.tsx";
import { axis, component, type Given, isMoment, label, one, rows } from "../spec.ts";

export default component<Omit<ChartProps, Given> & { readonly window?: NonNullable<WindowedProps["spans"]> }>()({
	data: rows,
	options: obj({
		mark: one(["line", "bar", "scatter"]),
		x: axis,
		y: axis,
		series: opt(
			str({ description: "The column that splits rows into lines, or a bar into up to three side by side" }),
		),
		highlight: opt(
			arr(str(), {
				maxItems: 2,
				description: "The series in colour. For bars without series: the bars in colour. The rest are grey",
			}),
		),
		size: opt(axis),
		names: opt(str({ description: "The column that names a dot, written beside it. For a few dots" })),
		across: opt(bool({ description: "Bars lie across, named on the left. x is still the category" })),
		sort: opt(one(["up", "down"])),
		references: opt(
			arr(
				obj({
					axis: one(["x", "y"], { description: "The axis as named in these options, however the bars lie" }),
					at: unsafe<number | string>({
						type: ["number", "string"],
						description: "A number, or a date such as 2026-10-14 on an axis of dates",
					}),
					label: str(),
				}),
			),
		),
		also: opt(arr(axis, { description: "Columns the tooltip also says" })),
		window: opt(
			arr(obj({ label, steps: int({ minimum: 1, description: "Dates back from the last" }) }), {
				description:
					"For a long line over dates: the whole of it small beneath, to drag on. These are lengths to jump to",
			}),
		),
	}),

	tabled: true,
	room: ({ across, window }) => (across ? undefined : window ? "tall" : "short"),
	still: ({ mark }) => (mark === "line" ? "line chart" : undefined),
	named({ x, y, size, series, names, also = [] }) {
		const axes = [x, y, ...(size ? [size] : [])];
		return {
			moments: [...axes, ...also],
			columns: [...[...axes, ...also].map((a) => a.id), ...(series ? [series] : []), ...(names ? [names] : [])],
			numbers: axes.filter((a) => (a.scale ?? "number") === "number").map((a) => a.id),
		};
	},
	needs: ({ x, y }) => [x.id, y.id],
	once({ mark, x, series }) {
		if (mark === "scatter") return undefined;
		return {
			what: mark === "bar" ? "bar" : "point",
			of: (row) => [row[x.id], ...(series ? [row[series]] : [])].join(", "),
			...(mark === "line" && { hint: "Name the column that splits lines as series" }),
		};
	},
	misset({ options: { mark, x, y, across, references = [], window } }) {
		if (window && (mark !== "line" || x.scale !== "date")) return "options.window: is for lines over dates";
		if (mark === "bar" && x.scale !== "category") return 'options.x: bars need scale "category" here, across or not';
		if (mark !== "scatter" && (y.scale ?? "number") !== "number") return "options.y: must be the measure, a number";
		if (across && mark !== "bar") return "options.across: is for bars";
		for (const { axis: on, at, label } of references) {
			const { scale = "number" } = on === "x" ? x : y;
			if (scale === "category") return `options.references: "${label}" can’t stand on an axis of names`;
			if (scale === "date" ? typeof at !== "string" || !isMoment("date", at) : typeof at !== "number")
				return `options.references: "${label}" needs ${scale === "date" ? "a date, such as 2026-10-14" : "a number"}`;
		}
		return undefined;
	},
	untrue(rows, { mark, series }) {
		if (mark !== "bar" || !series) return undefined;
		const many = new Set(rows.map((row) => String(row[series]))).size;
		return many > 3
			? `${many} bars side by side for each name, and three can be told apart. Use a heatmap`
			: undefined;
	},
});
