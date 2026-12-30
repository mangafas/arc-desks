import { Network } from "../../ui/network.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ value, said, options, opens }) => (
	<Network
		key={JSON.stringify(value.nodes.filter((n) => n.changed).map((n) => n.id))}
		{...options}
		{...said}
		nodes={value.nodes}
		links={value.links}
		onOpen={opens(value.nodes)}
	/>
));
