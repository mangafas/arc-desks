import { type Span, Trace } from "../../ui/spans.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, tile, list }) => (
	<Trace {...options} label={tile.title} spans={list<Span>()} />
));
