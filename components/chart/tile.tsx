import { Chart } from "../../ui/chart.tsx";
import { Windowed } from "../../ui/window.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options: { window, ...own }, said, rows, onOpen }) =>
	window ? (
		<Windowed {...own} {...said} spans={window} rows={rows} />
	) : (
		<Chart {...own} {...said} rows={rows} onOpen={onOpen} />
	),
);
