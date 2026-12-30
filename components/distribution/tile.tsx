import { Distribution } from "../../ui/spread.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, tile, rows }) => {
	const values = rows.map((row) => row[options.value.id]).filter((v) => typeof v === "number");
	return <Distribution {...options} label={tile.title} values={values} />;
});
