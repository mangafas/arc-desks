import { obj, str } from "@earendil-works/pi-schema";
import type { OutcomesProps } from "../../ui/outcomes.tsx";
import { component, type Given, id, rows, states } from "../spec.ts";

export default component<
	Omit<OutcomesProps, Given | "tries"> & { readonly row: string; readonly column: string; readonly result: string }
>()({
	data: rows,
	options: obj({
		row: id,
		column: id,
		result: str({ minLength: 1, description: "The column that holds one of the states" }),
		states,
	}),

	room: () => "listed",
	named: ({ row, column, result }) => ({ columns: [row, column, result] }),
	worded: ({ result, states: known }) => ({ column: result, states: known }),
});
