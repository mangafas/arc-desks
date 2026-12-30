import { Heatmap } from "../../ui/heat.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, rows, onOpen }) => (
	<Heatmap {...options} {...said} rows={rows} onOpen={onOpen} />
));
