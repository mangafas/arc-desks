import { Limits, type LimitsProps } from "../../ui/bars.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, list, onOpen }) => (
	<Limits {...options} {...said} items={list<LimitsProps["items"][number]>()} onOpen={onOpen} />
));
