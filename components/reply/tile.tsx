import type { Reply } from "../../arc/work.ts";
import { ReplyTile } from "../../doing.tsx";
import { aboutOf } from "../../kit/fit.ts";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, tile, held, list, doing }) => {
	const about = aboutOf(tile, held);
	return (
		<ReplyTile
			key={about}
			{...options}
			label={tile.title}
			replies={list<Reply>()}
			about={about}
			empty={tile.empty}
			doing={doing}
		/>
	);
});
