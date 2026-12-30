import { SendTile } from "../../doing.tsx";
import { aboutOf } from "../../kit/fit.ts";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ value, options, tile, held, hold, doing }) => {
	const about = aboutOf(tile, held);
	const draft = (value || null) as Parameters<typeof SendTile>[0]["draft"];
	// Another thing to write about is another draft: nothing typed for one is sent about the other.
	return (
		<SendTile
			key={JSON.stringify([about, draft])}
			{...options}
			// React keeps `key` for itself, so what a run asks goes by another name.
			asks={options.key}
			label={tile.title}
			draft={draft}
			about={about}
			sets={tile.sets ?? {}}
			hold={hold}
			doing={doing}
		/>
	);
});
