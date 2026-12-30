import { Multiples } from "../../ui/tiles.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, rows, opens }) => {
	const named = rows.map((row) => ({ ...row, id: String(row[options.series]) }));
	return <Multiples {...options} {...said} rows={rows} onOpen={opens(named)} />;
});
