import { Bridge, type BridgeProps } from "../../ui/bars.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, list }) => (
	<Bridge {...options} {...said} steps={list<BridgeProps["steps"][number]>()} />
));
