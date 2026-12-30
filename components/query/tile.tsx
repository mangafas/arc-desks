import { QueryTile } from "../../doing.tsx";
import { filled } from "../../kit/fit.ts";
import type { Row } from "../../ui/types.ts";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, tile, value, held, ask }) => (
	<QueryTile
		{...options}
		label={tile.title}
		rows={(value ?? []) as readonly Row[]}
		asked={{ ...tile.ask!, args: filled(tile, held) }}
		ask={ask}
	/>
));
