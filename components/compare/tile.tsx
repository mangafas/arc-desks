import { Compare, type CompareProps } from "../../ui/compare.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, rows, list, onOpen }) => (
	<Compare
		{...options}
		{...said}
		options={list<CompareProps["options"][number]>()}
		values={Object.fromEntries(rows.map((row) => [row.id, row]))}
		onOpen={onOpen}
	/>
));
