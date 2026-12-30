import { Stack } from "../../ui/bars.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options: { at, part, ...own }, said, rows, opens }) => {
	const parts = rows.flatMap((row) => {
		const value = row[own.value.id];
		return typeof value === "number"
			? [{ id: String(row.id), at: String(row[at]), part: String(row[part]), value }]
			: [];
	});
	// A press is on a bar, so a row is found by the bar's name.
	const bars = rows.map((row) => ({ ...row, id: String(row[at]) }));
	return <Stack {...own} {...said} rows={parts} onOpen={opens(bars)} />;
});
