import { Tubes } from "../../ui/tubes.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ value, options, said, opens }) => (
	<Tubes {...options} {...said} {...value} onOpen={opens(value.stops)} />
));
