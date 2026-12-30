import { Ranges, type RangesProps } from "../../ui/spread.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, list, onOpen }) => (
	<Ranges {...options} {...said} items={list<RangesProps["items"][number]>()} onOpen={onOpen} />
));
