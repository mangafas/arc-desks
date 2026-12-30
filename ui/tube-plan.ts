// Where everything on a tube map stands. A source is a line, a type of data a stop. What one source alone fills stands
// along its line. What is made from several stands further right, one column past the last of them. A line that has to
// pass a column has a place of its own there, so it never runs through another stop or its name.
import type { Link } from "./graph.tsx";
import { after, layers } from "./layers.ts";

type Named = { readonly id: string; readonly label: string };
export type Seat = { readonly id: string; readonly x: number; readonly y: number };
export type StopSeat = Seat & {
	/** Its name, in one line or two. */
	readonly lines: readonly string[];
	readonly width: number;
	/** How many lines come in, which makes the ring longer. */
	readonly ways: number;
};
/** A stretch of line between two columns. */
export type Stretch = {
	readonly key: string;
	readonly path: string;
	/** What it starts from, and the stops it goes on to. */
	readonly from: string;
	readonly to: readonly string[];
	/** The one source all of it comes from. None where several have met. */
	readonly source: string | undefined;
};
export type Plan = {
	readonly pills: readonly Seat[];
	readonly stops: readonly StopSeat[];
	readonly stretches: readonly Stretch[];
	readonly width: number;
	readonly height: number;
	/** Of the drawing to its place. 1 where there is room. */
	readonly scale: number;
};

export const PILL = 136;
/** Between lines that come into one stop. */
export const APART = 6;
const [NAME, LETTER, LINE, TRACK, AIR] = [112, 6.9, 15, 7, 5];

/** A name in at most two lines. What is still too long is cut. */
export function wrapped(label: string): readonly string[] {
	const most = Math.floor(NAME / LETTER);
	const lines = [""];
	for (const word of label.split(/\s+/)) {
		const last = lines.at(-1)!;
		if (last === "" || last.length + word.length + 1 <= most) lines[lines.length - 1] = `${last} ${word}`.trim();
		else lines.push(word);
	}
	const two = lines.length > 2 ? [lines[0]!, lines.slice(1).join(" ")] : lines;
	return two.map((line) => (line.length > most ? `${line.slice(0, most - 1)}…` : line));
}

type Cell = { readonly top: number; readonly bottom: number };
/** What has to stand on one height: a source with its stops, a stop, or a line that passes. */
type Block = { readonly id: string; readonly cells: Map<number, Cell> };
type Edge = {
	readonly gap: number;
	readonly from: string;
	readonly a: Block;
	readonly b: Block;
	/** The stop it ends in, where that has several ways in. */
	readonly into: string | undefined;
	readonly to: readonly string[];
};
type Draft = {
	readonly blocks: readonly Block[];
	readonly edges: readonly Edge[];
	readonly column: ReadonlyMap<string, number>;
	readonly blockOf: ReadonlyMap<string, Block>;
	readonly ways: ReadonlyMap<string, readonly string[]>;
};

/** The columns and what stands on one height, with at most `most` stops of one source in a row. */
function draft(
	sources: readonly Named[],
	stops: readonly Named[],
	links: readonly Link[],
	most: number,
	early: boolean,
): Draft {
	const known = new Set([...sources, ...stops].map(({ id }) => id));
	const real = links.filter((l) => known.has(l.from) && known.has(l.to));
	const from = Map.groupBy(real, (l) => l.to);
	const onward = Map.groupBy(real, (l) => l.from);
	const isSource = new Set(sources.map(({ id }) => id));
	const alone = (id: string) => {
		const some = from.get(id) ?? [];
		return some.length === 1 && isSource.has(some[0]!.from);
	};
	const name = new Map(stops.map((stop) => [stop.id, wrapped(stop.label)]));
	const stopCell = (id: string, ways = 1): Cell => {
		const half = 9 + ((ways - 1) * APART) / 2;
		return { top: half + 6 + LINE * (name.get(id)!.length + 1), bottom: half };
	};
	const pass: Cell = { top: 3, bottom: 3 };
	const column = new Map<string, number>();
	const blockOf = new Map<string, Block>();
	const blocks: Block[] = [];
	const edges: Edge[] = [];
	const block = (id: string) => {
		const made: Block = { id, cells: new Map() };
		blocks.push(made);
		return made;
	};
	for (const { id } of sources) {
		const line = block(id);
		line.cells.set(0, { top: 14, bottom: 14 });
		column.set(id, 0);
		blockOf.set(id, line);
		const own = stops.filter((stop) => alone(stop.id) && from.get(stop.id)![0]!.from === id).map((stop) => stop.id);
		const rows = Array.from({ length: Math.ceil(own.length / most) }, () => ({
			leads: [] as string[],
			ends: [] as string[],
		}));
		const shortest = () =>
			rows.toSorted((a, b) => a.leads.length + a.ends.length - b.leads.length - b.ends.length)[0]!;
		// What leads on stands at the end of a row, so that its line goes on from there, or at the start.
		for (const stop of own.filter((stop) => onward.has(stop))) shortest().leads.push(stop);
		for (const stop of own.filter((stop) => !onward.has(stop))) shortest().ends.push(stop);
		rows.forEach(({ leads, ends }, r) => {
			const row = early ? [...leads, ...ends] : [...ends, ...leads];
			const on = r === 0 ? line : block(`${id} ${r}`);
			row.forEach((stop, i) => {
				on.cells.set(i + 1, stopCell(stop));
				column.set(stop, i + 1);
				blockOf.set(stop, on);
				edges.push({ gap: i, from: id, a: i === 0 ? line : on, b: on, into: undefined, to: row.slice(i) });
			});
		});
	}
	const depth = layers([...known], real);
	const ways = new Map<string, readonly string[]>();
	const joined = stops.filter(({ id }) => !alone(id)).toSorted((a, b) => depth.get(a.id)! - depth.get(b.id)!);
	for (const { id } of joined) {
		const some = [...new Set((from.get(id) ?? []).map((l) => l.from))];
		column.set(id, Math.max(0, ...some.map((one) => column.get(one) ?? 0)) + 1);
		const own = block(id);
		own.cells.set(column.get(id)!, stopCell(id, Math.max(1, some.length)));
		blockOf.set(id, own);
		ways.set(id, some);
	}
	for (const [start, its] of onward) {
		const ends = [...new Set(its.map((l) => l.to))].filter((id) => ways.has(id));
		if (ends.length === 0) continue;
		const at = column.get(start)!;
		const last = Math.max(...ends.map((id) => column.get(id)!));
		const home = blockOf.get(start)!;
		const free = Math.max(...home.cells.keys()) === at;
		const run = last - at < 2 ? undefined : free ? home : block(`${start} on`);
		for (let c = at + 1; c < last; c++) {
			run!.cells.set(c, pass);
			const on = ends.filter((id) => column.get(id)! > c);
			edges.push({ gap: c - 1, from: start, a: c === at + 1 ? home : run!, b: run!, into: undefined, to: on });
		}
		for (const id of ends) {
			const gap = column.get(id)! - 1;
			edges.push({ gap, from: start, a: gap === at ? home : run!, b: blockOf.get(id)!, into: id, to: [id] });
		}
	}
	return { blocks, edges, column, blockOf, ways };
}

type Placed = { readonly y: readonly number[]; readonly height: number; readonly cost: number };
/** A draft as numbers, as it is tried in some thousands of orders. A block is its place in `blocks`. */
type Counted = {
	readonly cells: readonly (readonly (readonly [column: number, top: number, bottom: number])[])[];
	readonly tops: readonly number[];
	readonly bottoms: readonly number[];
	readonly edges: readonly (readonly [a: number, b: number, from: number])[];
	readonly gaps: readonly (readonly number[])[];
	/** For each stop with several ways in, its edges. */
	readonly entries: readonly (readonly number[])[];
	readonly columns: number;
};
function counted({ blocks, edges, column }: Draft): Counted {
	const at = new Map(blocks.map((block, i) => [block, i]));
	const cells = blocks.map((block) => [...block.cells].map(([c, { top, bottom }]) => [c, top, bottom] as const));
	const starts = new Map([...new Set(edges.map((e) => e.from))].map((from, i) => [from, i]));
	const group = (key: (e: Edge) => string | number | undefined) => {
		const some = edges.flatMap((e, i) => (key(e) === undefined ? [] : [i]));
		return [...Map.groupBy(some, (i) => key(edges[i]!)).values()];
	};
	return {
		cells,
		tops: cells.map((some) => Math.max(...some.map(([, top]) => top))),
		bottoms: cells.map((some) => Math.max(...some.map(([, , bottom]) => bottom))),
		edges: edges.map((e) => [at.get(e.a)!, at.get(e.b)!, starts.get(e.from)!]),
		gaps: group((e) => e.gap),
		entries: group((e) => e.into),
		columns: Math.max(0, ...column.values()) + 1,
	};
}
/** Where a line comes into a stop, off its middle: in the order they come, so that they don't cross on the way in. */
function slots({ edges, entries }: Counted, order: readonly number[]): readonly number[] {
	const rank: number[] = [];
	order.forEach((block, i) => {
		rank[block] = i;
	});
	const off = edges.map(() => 0);
	for (const some of entries)
		some
			.toSorted((a, b) => rank[edges[a]![0]]! - rank[edges[b]![0]]!)
			.forEach((edge, i) => {
				off[edge] = (i - (some.length - 1) / 2) * APART;
			});
	return off;
}

/** Heights for blocks in an order from top to bottom: as tight as they go, then each as near to what it is tied to as it can. */
function settle(plan: Counted, order: readonly number[], rounds: number): Placed {
	const { cells, tops, bottoms, edges } = plan;
	const y: number[] = new Array(cells.length).fill(0);
	const above: (readonly [number, number])[][] = cells.map(() => []);
	const below: (readonly [number, number])[][] = cells.map(() => []);
	const last: number[] = new Array(plan.columns).fill(-1);
	const foot: number[] = new Array(plan.columns).fill(0);
	let height = 0;
	for (const block of order) {
		let at = tops[block]!;
		for (const [c, top, bottom] of cells[block]!) {
			const over = last[c]!;
			if (over >= 0) {
				const need = foot[c]! + AIR + top;
				above[block]!.push([over, need]);
				below[over]!.push([block, need]);
				at = Math.max(at, y[over]! + need);
			}
			last[c] = block;
			foot[c] = bottom;
		}
		y[block] = at;
		height = Math.max(height, at + bottoms[block]!);
	}
	const slot = slots(plan, order);
	const ties: (readonly [number, number])[][] = cells.map(() => []);
	edges.forEach(([a, b], i) => {
		if (a === b) return;
		ties[a]!.push([b, slot[i]!]);
		ties[b]!.push([a, -slot[i]!]);
	});
	for (let round = 0; round < rounds; round++) {
		for (let i = 0; i < order.length; i++) {
			const block = order[round % 2 === 0 ? order.length - 1 - i : i]!;
			const tied = ties[block]!;
			if (tied.length === 0) continue;
			let low = tops[block]!;
			for (const [other, need] of above[block]!) low = Math.max(low, y[other]! + need);
			let high = height - bottoms[block]!;
			for (const [other, need] of below[block]!) high = Math.min(high, y[other]! - need);
			let mean = 0;
			for (const [other, by] of tied) mean += (y[other]! + by) / tied.length;
			let to = mean;
			if (round >= rounds - 2) {
				// Straight on from one of them reads better than halfway between two.
				let least = Number.POSITIVE_INFINITY;
				for (const [other, by] of tied) {
					const one = y[other]! + by;
					if (one < low - 0.01 || one > high + 0.01 || Math.abs(one - mean) >= least) continue;
					least = Math.abs(one - mean);
					to = one;
				}
			}
			y[block] = Math.min(high, Math.max(low, to));
		}
	}
	let cost = height * 0.6;
	for (const some of plan.gaps)
		for (let i = 0; i < some.length; i++) {
			const [a, b, from] = edges[some[i]!]!;
			const [start, end] = [y[a]!, y[b]! + slot[some[i]!]!];
			const off = Math.abs(start - end);
			cost += off * 0.25 + (off > 2 ? 14 : 0);
			for (let j = i + 1; j < some.length; j++) {
				const [c, d, other] = edges[some[j]!]!;
				if (other !== from && (start - y[c]!) * (end - y[d]! - slot[some[j]!]!) < 0) cost += 40;
			}
		}
	return { y, height, cost };
}

/** The order in which least crosses: each block is tried in every place, until that helps no more. */
function ordered(plan: Draft): { readonly order: readonly number[]; readonly cost: number } {
	const numbers = counted(plan);
	const at = new Map(plan.blocks.map((block, i) => [block, i]));
	const first = plan.blocks.map((_, i) => i);
	for (const [id, ways] of plan.ways) {
		const some = ways.map((way) => first[at.get(plan.blockOf.get(way)!)!]!);
		if (some.length > 0) first[at.get(plan.blockOf.get(id)!)!] = some.reduce((a, b) => a + b, 0) / some.length + 0.01;
	}
	let order: readonly number[] = plan.blocks.map((_, i) => i).toSorted((a, b) => first[a]! - first[b]!);
	let { cost } = settle(numbers, order, 4);
	// Past this many it would hold up the page, and no order makes such a map easy to read.
	for (let round = 0; round < (plan.blocks.length > 60 ? 0 : 3); round++) {
		const before = cost;
		for (let block = 0; block < plan.blocks.length; block++) {
			const rest = order.filter((other) => other !== block);
			for (let i = 0; i <= rest.length; i++) {
				const tried = rest.toSpliced(i, 0, block);
				const next = settle(numbers, tried, 4).cost;
				if (next < cost - 0.01) [order, cost] = [tried, next];
			}
		}
		if (cost > before - 0.5) break;
	}
	return { order, cost };
}

/** Across, then down, then across, with the corners cut. */
function route(x1: number, y1: number, turn: number, x2: number, y2: number): string {
	const off = Math.abs(y2 - y1);
	if (off < 0.5) return `M${x1},${y1}H${x2}`;
	const cut = Math.min(9, off / 2);
	const way = Math.sign(y2 - y1);
	return `M${x1},${y1}H${turn - cut}L${turn},${y1 + way * cut}V${y2 - way * cut}L${turn + cut},${y2}H${x2}`;
}

function drawn(
	plan: Draft,
	order: readonly number[],
	stops: readonly Named[],
	sources: readonly Named[],
	room: number,
) {
	const numbers = counted(plan);
	const { columns } = numbers;
	const { y: heights, height } = settle(numbers, order, 14);
	const y = new Map(plan.blocks.map((block, i) => [block, heights[i]!]));
	const off = slots(numbers, order);
	const by = new Map(plan.edges.map((edge, i) => [edge, off[i]!]));
	const slot = (edge: Edge) => by.get(edge)!;
	const names = new Map(stops.map((stop) => [stop.id, wrapped(stop.label)]));
	const wide = (id: string) => Math.max(48, ...names.get(id)!.map((line) => Math.ceil(line.length * LETTER)));
	const half = Array.from({ length: columns }, (_, c) =>
		c === 0 ? PILL / 2 : Math.max(24, ...stops.filter((s) => plan.column.get(s.id) === c).map((s) => wide(s.id) / 2)),
	);
	/** The lines that turn in each gap, the ones that would cross fewest first. */
	const turns = Array.from({ length: columns - 1 }, (_, gap) => {
		const some = plan.edges.filter((e) => e.gap === gap);
		const far = [...Map.groupBy(some, (e) => e.from)].flatMap(([from, its]) => {
			const start = y.get(its[0]!.a)!;
			const off = its
				.map((e) => y.get(e.b)! + slot(e) - start)
				.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);
			return Math.abs(off) < 0.5 ? [] : [{ from, start, down: off > 0 }];
		});
		return [
			...far.filter((f) => !f.down).toSorted((a, b) => a.start - b.start),
			...far.filter((f) => f.down).toSorted((a, b) => b.start - a.start),
		].map((f) => f.from);
	});
	const gaps = turns.map((some) => 12 + TRACK * (some.length + 1));
	const need = half.reduce((all, h) => all + 2 * h, 0) + gaps.reduce((a, b) => a + b, 0);
	const more = room > need && gaps.length > 0 ? (room - need) / gaps.length : 0;
	const x: number[] = [];
	half.forEach((h, c) => {
		x.push(c === 0 ? h : x[c - 1]! + half[c - 1]! + gaps[c - 1]! + more + h);
	});
	const upstream = new Map<string, ReadonlySet<string>>();
	const back = plan.edges.flatMap((e) => e.to.map((to) => ({ from: to, to: e.from })));
	const isSource = new Set(sources.map(({ id }) => id));
	const only = (id: string) => {
		if (isSource.has(id)) return id;
		if (!upstream.has(id)) upstream.set(id, new Set([...after([id], back)].filter((one) => isSource.has(one))));
		const some = [...upstream.get(id)!];
		return some.length === 1 ? some[0] : undefined;
	};
	const stretches = plan.edges.map((e): Stretch => {
		const [x1, x2] = [x[e.gap]!, x[e.gap + 1]!];
		const track = turns[e.gap]!.indexOf(e.from);
		const [start, wideGap] = [x1 + half[e.gap]!, gaps[e.gap]! + more];
		const turn = start + ((track + 1) * wideGap) / (turns[e.gap]!.length + 1);
		return {
			key: `${e.from}>${e.gap}>${e.to.join()}`,
			path: route(x1, y.get(e.a)!, turn, x2, y.get(e.b)! + slot(e)),
			from: e.from,
			to: e.to,
			source: only(e.from),
		};
	});
	const width = Math.max(room, need);
	return {
		pills: sources.map(({ id }) => ({ id, x: PILL / 2, y: y.get(plan.blockOf.get(id)!)! })),
		stops: stops.map(({ id }) => ({
			id,
			x: x[plan.column.get(id)!]!,
			y: y.get(plan.blockOf.get(id)!)!,
			lines: names.get(id)!,
			width: 2 * half[plan.column.get(id)!]!,
			ways: Math.max(1, plan.ways.get(id)?.length ?? 1),
		})),
		stretches,
		width,
		height: height + 4,
		scale: Math.min(1, room / width),
	};
}

/** Draws the map for a place of some width: few crossings, and wide rather than tall as far as there is room. */
export function mapper(
	sources: readonly Named[],
	stops: readonly Named[],
	links: readonly Link[],
): (room: number) => Plan {
	const drafts = [5, 4, 3, 2].flatMap((most) =>
		[true, false].map((early) => {
			const one = draft(sources, stops, links, most, early);
			// What takes long is done once, and only for the ones that are wanted.
			let kept: ReturnType<typeof ordered> | undefined;
			return {
				one,
				need: PILL + Math.max(0, ...one.column.values()) * (NAME + 26),
				best: () => {
					kept ??= ordered(one);
					return kept;
				},
			};
		}),
	);
	const least = Math.min(...drafts.map(({ need }) => need));
	return (room) => {
		// Those no wider than their place, or else the narrowest there is.
		const fit = drafts.filter(({ need }) => need <= Math.max(room, least));
		const best = fit.reduce((a, b) => (b.best().cost < a.best().cost ? b : a));
		return drawn(best.one, best.best().order, stops, sources, room);
	};
}

/** What a press lights: the links from which this comes, and those that rest on it. */
export function lit(
	id: string,
	links: readonly Link[],
): { readonly ids: ReadonlySet<string>; readonly links: ReadonlySet<string> } {
	const down = after([id], links);
	const up = after(
		[id],
		links.map((l) => ({ from: l.to, to: l.from })),
	);
	const on = links.filter(
		(l) =>
			(up.has(l.from) && (up.has(l.to) || l.to === id)) || (down.has(l.to) && (down.has(l.from) || l.from === id)),
	);
	return { ids: new Set([id, ...up, ...down]), links: new Set(on.map((l) => `${l.from}>${l.to}`)) };
}
