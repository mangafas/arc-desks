import { Slope, type SlopeProps } from "../../ui/slope.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, tile, list }) => (
	<Slope {...options} label={tile.title} rows={list<SlopeProps["rows"][number]>()} />
));
