import { Outcomes } from "../../ui/outcomes.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options: { row, column, result, states }, said, rows, onOpen }) => {
	const tries = rows.map((one) => ({
		id: String(one.id),
		row: String(one[row]),
		column: String(one[column]),
		result: String(one[result]),
	}));
	return <Outcomes {...said} states={states} tries={tries} onOpen={onOpen} />;
});
