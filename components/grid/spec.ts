import { arr, bool, map, num, obj, opt, str } from "@earendil-works/pi-schema";
import type { GridProps } from "../../ui/grid.tsx";
import { component, type Given, help, id, label, linked, reddened, rows } from "../spec.ts";

export default component<Omit<GridProps, Given | "auto" | "onLink">>()({
	data: rows,
	options: obj({
		columns: arr(
			obj({
				id,
				label,
				total: opt(bool({ description: "Added up per group and in all. Only for measures that share a unit" })),
				hidden: opt(bool()),
				help,
				opens: opt(obj(linked, { description: "Each name in this column is a link to the page of that thing" })),
				flag: opt(
					str({ description: "A column that is true where this value is out of line. It is orange there" }),
				),
				...reddened,
			}),
			{ minItems: 1, description: "In order. The first names the row" },
		),
		marks: opt(
			obj(
				{
					column: str({ minLength: 1, description: "The column that says which kind a row is" }),
					kinds: arr(obj({ id: str(), label }), { minItems: 1, maxItems: 4 }),
				},
				{
					description:
						"A square before each name, with a key: green, blue, purple and grey, in the order of kinds. Such as real, worked out and invented",
				},
			),
		),
		groups: opt(arr(str(), { description: "Columns a reader may group by, one inside another. Needs toolbar" })),
		view: opt(
			obj({
				groupBy: opt(arr(str(), { description: "The levels it starts with, outermost first" })),
				sort: opt(obj({ column: str(), desc: opt(bool()) })),
				hidden: opt(arr(str())),
				order: opt(arr(str())),
				widths: opt(map(num())),
			}),
		),
		toolbar: opt(bool({ description: "Search, grouping and the choice of columns" })),
	}),

	room: () => "listed",
	// A table shows a row that has nothing in it too.
	needs: () => [],
	named: ({ columns, marks, view, groups = [] }) => ({
		columns: [
			...columns.flatMap((c) => [c.id, ...(c.flag ? [c.flag] : []), ...Object.values(c.opens?.sets ?? {})]),
			...(marks ? [marks.column] : []),
			...groups,
			...(view?.groupBy ?? []),
			...(view?.sort ? [view.sort.column] : []),
		],
		moments: columns,
		numbers: columns.filter((c) => c.kind === "number" || c.total).map((c) => c.id),
		hidden: [...columns.filter((c) => c.hidden).map((c) => c.id), ...(view?.hidden ?? [])],
		title: columns[0]!.id,
	}),
	links: ({ columns }) =>
		columns.flatMap(({ id, opens }) => (opens ? [{ column: id, opens, where: `options.columns.${id}.opens` }] : [])),
});
