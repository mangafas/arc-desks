import { Lanes, type LanesProps } from "../../ui/spans.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, list, onOpen }) => (
	<Lanes {...options} {...said} items={list<LanesProps["items"][number]>()} onOpen={onOpen} />
));
