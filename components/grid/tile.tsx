import { Grid } from "../../ui/grid.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, rows, onOpen, links }) => (
	<Grid {...options} {...said} rows={rows} onOpen={onOpen} onLink={links} />
));
