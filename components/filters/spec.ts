import { arr, obj } from "@earendil-works/pi-schema";
import { component, id, label, rows } from "../spec.ts";

export default component()({
	data: rows,
	options: obj({
		filters: arr(obj({ id, label }), {
			minItems: 1,
			description: "The columns to choose by. The choices are what is in them. Each has to be in `sets`",
		}),
	}),

	turned: "narrows",
	named: ({ filters }) => ({ columns: filters.map((filter) => filter.id) }),
	misset({ options: { filters }, set }) {
		const idle = filters.find((filter) => !set.includes(filter.id));
		if (idle) return `sets: nothing is set by the filter ${idle.id}`;
		const other = set.find((column) => !filters.some((filter) => filter.id === column));
		return other && `sets: there is no filter ${other}`;
	},
});
