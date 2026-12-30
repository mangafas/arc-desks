import { Diff } from "../../ui/changes.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ value, options, tile }) => (
	<Diff {...options} label={tile.title} before={value.before} after={value.after} />
));
