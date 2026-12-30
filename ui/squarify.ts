export type Box = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** Lays areas in a box, largest first, each as near a square as it can be (Bruls, Huizing, van Wijk). */
export function squarify(sizes: readonly number[], box: Box): Box[] {
	const total = sizes.reduce((a, b) => a + b, 0);
	const boxes = new Array<Box>(sizes.length);
	if (total <= 0 || box.w <= 0 || box.h <= 0) return sizes.map(() => ({ x: box.x, y: box.y, w: 0, h: 0 }));
	const areas = sizes
		.map((size, i) => ({ i, area: (size / total) * box.w * box.h }))
		.toSorted((a, b) => b.area - a.area);
	let { x, y, w, h } = box;
	const worst = (row: readonly { area: number }[], side: number) => {
		const all = row.reduce((a, b) => a + b.area, 0);
		return Math.max(
			...row.map(({ area }) => Math.max((side * side * area) / all ** 2, all ** 2 / (side * side * area))),
		);
	};
	for (let from = 0; from < areas.length; ) {
		const side = Math.min(w, h);
		let to = from + 1;
		while (to < areas.length && worst(areas.slice(from, to + 1), side) <= worst(areas.slice(from, to), side)) to++;
		const row = areas.slice(from, to);
		const thick = side > 0 ? row.reduce((a, b) => a + b.area, 0) / side : 0;
		let along = 0;
		for (const { i, area } of row) {
			const long = thick > 0 ? area / thick : 0;
			boxes[i] = w >= h ? { x, y: y + along, w: thick, h: long } : { x: x + along, y, w: long, h: thick };
			along += long;
		}
		if (w >= h) [x, w] = [x + thick, w - thick];
		else [y, h] = [y + thick, h - thick];
		from = to;
	}
	return boxes;
}
