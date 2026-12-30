import type { Figure } from "../../ui/figures.tsx";
import { Record as Facts } from "../../ui/record.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ tile, list }) => {
	const facts = Map.groupBy(list<Figure & { readonly section: string }>(), (row) => row.section);
	const sections = [...facts].map(([title, fields]) => ({ title, fields }));
	return <Facts untitled record={facts.size > 0 ? { id: tile.title, title: tile.title, sections } : null} />;
});
