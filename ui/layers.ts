import type { Link } from "./graph.tsx";

/** How far each thing is from a start, by its longest way there. A loop is cut where it closes. */
export function layers(ids: readonly string[], links: readonly Link[]): Map<string, number> {
	const depth = new Map<string, number>();
	const visit = (id: string, on: ReadonlySet<string>): number => {
		const known = depth.get(id);
		if (known !== undefined) return known;
		const before = links.filter((l) => l.to === id && !on.has(l.from) && l.from !== id);
		const at = Math.max(-1, ...before.map((l) => visit(l.from, new Set([...on, id])))) + 1;
		if (on.size === 0 || before.length === links.filter((l) => l.to === id).length) depth.set(id, at);
		return at;
	};
	for (const id of ids) depth.set(id, visit(id, new Set()));
	return depth;
}

/** Everything that follows from some things, themselves left out. */
export function after(from: Iterable<string>, links: readonly Link[]): Set<string> {
	const start = new Set(from);
	const found = new Set(start);
	for (const id of found) for (const link of links) if (link.from === id) found.add(link.to);
	return new Set([...found].filter((id) => !start.has(id)));
}
