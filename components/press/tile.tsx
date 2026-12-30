import { PressTile } from "../../doing.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, press, tile, hold, doing }) => (
	<PressTile {...options} {...press} sets={tile.sets ?? {}} hold={hold} doing={doing} />
));
