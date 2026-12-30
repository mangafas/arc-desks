import { Cells, cellsOf } from "../../ui/cells.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, rows, onOpen }) => (
	<Cells {...options} {...said} cells={cellsOf(rows)} onOpen={onOpen} />
));
