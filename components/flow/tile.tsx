import { Flow, type FlowProps } from "../../ui/flow.tsx";
import type { Row } from "../../ui/types.ts";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, list, opens, value }) => (
	<Flow
		{...options}
		{...said}
		links={list<FlowProps["links"][number]>()}
		onOpen={opens(spec.pressed!(value) as readonly Row[])}
	/>
));
