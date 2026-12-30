import { type Step, Steps } from "../../ui/work.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, tile, list }) => (
	<Steps {...options} label={tile.title} steps={list<Step>()} />
));
