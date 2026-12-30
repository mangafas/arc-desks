import { filled } from "../../kit/fit.ts";
import { type Answered, answer, type Query, type Table } from "../../ui/table-rows.ts";
import { Tables } from "../../ui/tables.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, list, tile, ask, held, hold }) => {
	const tables = list<Table>();
	const sets = Object.entries(tile.sets ?? {});
	// The page holds which table is open, where the tile sets the id of one.
	const [name] = sets.find(([, column]) => column === "id") ?? [];
	const open = name === undefined ? undefined : held[name];
	const load = async (query: Query): Promise<Answered> => {
		const own = tables.find((table) => table.id === query.table)?.data;
		if (own) return answer(own, query);
		if (!tile.ask) throw new Error("This example has no rows for this table");
		const { arc, key } = tile.ask;
		const { value, status, error } = await ask(arc, key, { ...filled(tile, held), rows: query });
		if (status !== "ok" && status !== "empty") throw new Error(error ?? `${arc} ${key}: ${status}`);
		// What is wrong with it the drawing says.
		return value as unknown as Answered;
	};
	return (
		<Tables
			{...options}
			label={said.label}
			tables={tables}
			load={load}
			open={typeof open === "string" ? open : undefined}
			onTable={
				sets.length === 0
					? undefined
					: (table) =>
							hold(
								Object.fromEntries(sets.map(([name, column]) => [name, table[column as keyof Table] ?? null])),
								Object.fromEntries(sets.map(([name]) => [name, table.label])),
							)
			}
		/>
	);
});
