import { Treemap } from "../../ui/treemap.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, rows, onOpen }) => (
	<Treemap {...options} {...said} rows={rows} onOpen={onOpen} />
));
