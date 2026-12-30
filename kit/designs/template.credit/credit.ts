// Made up: a credit book, and the numbers every tab of the wide desk draws from it. No name, price or rule is real.
// It is worked out from one seed, so a total is the same wherever it is shown.
import type { Json, Row } from "../../../ui/types.ts";

type Args = { readonly [name: string]: string | number | undefined };
type Rows = readonly Row[];

/** The same numbers every time, from a seed. */
export function seeded(seed: number): () => number {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const bell = (next: () => number) => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
const round = (value: number, digits = 0) => Number(value.toFixed(digits));
const sum = (rows: Rows, column: string) => rows.reduce((total, row) => total + Number(row[column] ?? 0), 0);
const by = (rows: Rows, column: string) => [...Map.groupBy(rows, (row) => String(row[column]))];

export const AS_OF = "2026-12-18";
const DAY = 86_400_000;
const dayAt = (from: string, days: number) => new Date(Date.parse(from) + days * DAY).toISOString().slice(0, 10);

const NAMES: Record<string, readonly string[]> = {
	Energy: ["Northwell Pipeline", "Cinder Oil", "Tallow Gas", "Osprey Offshore", "Brae Refining"],
	Industrials: ["Aster Works", "Corvid Aerospace", "Halden Steel", "Quarry & Lyle", "Pell Logistics"],
	Healthcare: ["Marlow Labs", "Saffron Care", "Ivory Devices", "Lumen Pharma", "Orchard Clinics"],
	Technology: ["Kestrel Systems", "Pinion Chips", "Vantage Cloud", "Moth Networks", "Tessel Data"],
	Consumer: ["Bramble Foods", "Larkspur Retail", "Copper Kettle", "Wren Apparel", "Juniper Hotels"],
	"Real estate": ["Harrow Towers", "Dovecote REIT", "Slate Malls", "Alder Storage", "Fenwick Homes"],
	Utilities: ["Meridian Power", "Clearwater Grid", "Solstice Wind", "Bastion Water", "Ember Heat"],
	Telecom: ["Signal Coast", "Hollow Towers", "Relay Mobile", "Tern Fibre", "Beacon Cable"],
};
export const RATINGS = ["A", "BBB", "BB", "B", "CCC"] as const;
const PD: Record<string, number> = { A: 0.08, BBB: 0.25, BB: 1.1, B: 4.2, CCC: 15 };
const SPREAD: Record<string, number> = { A: 62, BBB: 118, BB: 255, B: 470, CCC: 980 };
const REGIONS = ["Americas", "EMEA", "Asia"];
/** How much further than the market a sector's spreads go. */
const BETA: Record<string, number> = {
	Energy: 1.4,
	Industrials: 1,
	Healthcare: 0.7,
	Technology: 0.9,
	Consumer: 1.1,
	"Real estate": 1.6,
	Utilities: 0.5,
	Telecom: 1.2,
};

export const BOOK: Rows = (() => {
	const next = seeded(41);
	return Object.entries(NAMES).flatMap(([sector, names]) =>
		names.map((name) => {
			const pick = next();
			const rating = pick < 0.14 ? "A" : pick < 0.44 ? "BBB" : pick < 0.72 ? "BB" : pick < 0.93 ? "B" : "CCC";
			const commitment = Math.round(60 + next() ** 2 * 640) * (rating === "A" ? 1.4 : rating === "CCC" ? 0.5 : 1);
			const drawn = commitment * (0.2 + next() * 0.7);
			const hedged = next() < 0.35 ? 0 : commitment * next() * 0.6;
			const tenor = 1 + Math.floor(next() * 7);
			const spread = SPREAD[rating]! * (0.8 + next() * 0.45);
			const net = round(commitment) - round(hedged);
			return {
				id: name.toLowerCase().replaceAll(/[^a-z]+/g, "-"),
				name,
				sector,
				region: REGIONS[Math.floor(next() * 2.7)]!,
				rating,
				commitment: round(commitment),
				drawn: round(drawn),
				undrawn: round(commitment) - round(drawn),
				hedged: round(hedged),
				net,
				spread: round(spread),
				move: round(bell(next) * spread * 0.05 * BETA[sector]!, 0),
				tenor,
				bucket: tenor <= 2 ? "0–2y" : tenor <= 4 ? "3–4y" : tenor <= 6 ? "5–6y" : "7y+",
				maturity: dayAt(AS_OF, Math.round(tenor * 365 - next() * 300)),
				pd: PD[rating]!,
				loss: round((net * PD[rating]! * 0.6) / 100, 2),
				cs01: -round((net * Math.min(tenor, 5) * 0.88) / 10, 1),
				limit: Math.ceil((commitment * (0.88 + next() * 0.7)) / 25) * 25,
				review: dayAt(AS_OF, Math.round(next() * 90) - 6),
			};
		}),
	);
})();

const held = ({ id, sector, rating, region, bucket }: Args): Rows =>
	BOOK.filter(
		(r) =>
			(!id || r.id === id) &&
			(!sector || r.sector === sector) &&
			(!rating || r.rating === rating) &&
			(!region || r.region === region) &&
			(!bucket || r.bucket === bucket),
	);

const USD = { unit: "USD m", kind: "number" } as const;
export const MEASURES: Record<
	string,
	{ label: string; unit: string; kind: "number"; digits?: number; signed?: boolean }
> = {
	net: { label: "Net exposure", ...USD },
	commitment: { label: "Commitment", ...USD },
	hedged: { label: "Hedged", ...USD },
	loss: { label: "Expected loss", ...USD, digits: 1 },
	cs01: { label: "CS01", unit: "USD k per bp", kind: "number", signed: true },
};

/** 120 business days of spreads for each sector, ending at the book's own average. */
const DAYS = Array.from({ length: 170 }, (_, i) => dayAt(AS_OF, i - 169)).filter(
	(d) => new Date(d).getUTCDay() % 6 !== 0,
);
const average = (rows: Rows) => sum(rows, "spread") / Math.max(1, rows.length);
const HISTORY: Rows = by(BOOK, "sector").flatMap(([sector, rows], k) => {
	const next = seeded(900 + k);
	let level = average(rows);
	const back = DAYS.toReversed().map((date, i) => {
		const row = { id: `${sector}:${date}`, date, sector, spread: round(level, 1) };
		// A shock forty days back, which every sector felt in its own measure.
		level =
			level - bell(next) * 2.6 * BETA[sector]! - (i > 38 && i < 46 ? 6 * BETA[sector]! : 0) + (i < 30 ? 1.1 : 0);
		level = Math.max(30, level);
		return row;
	});
	return back.toReversed();
});

const TENORS = [1, 2, 3, 5, 7, 10];
const curveOf = (rating: string, date: string) => {
	const i = DAYS.indexOf(date);
	const heat = average(HISTORY.filter((r) => r.date === date)) / average(HISTORY.filter((r) => r.date === AS_OF));
	const flat = 0.55 + 0.25 * Math.sin((i / DAYS.length) * 5);
	return TENORS.map((tenor) =>
		round(
			SPREAD[rating]! * heat * (flat + (1 - flat) * Math.log1p(tenor) * 0.56) + (rating === "CCC" ? 120 / tenor : 0),
		),
	);
};

const cdf = (x: number) => {
	const t = 1 / (1 + 0.2316419 * Math.abs(x));
	const tail =
		Math.exp((-x * x) / 2) *
		0.3989423 *
		t *
		(0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
	return x > 0 ? 1 - tail : tail;
};
const inverse = (p: number) => {
	let [low, high] = [-6, 6];
	for (let i = 0; i < 40; i++)
		[low, high] = cdf((low + high) / 2) < p ? [(low + high) / 2, high] : [low, (low + high) / 2];
	return (low + high) / 2;
};
/** 4,000 years: names default together as one shared factor falls. Each year's loss, net of hedges, by sector. */
const YEARS = (() => {
	let kept: readonly { readonly [id: string]: number }[] | undefined;
	return () => {
		if (kept) return kept;
		const next = seeded(7);
		const bars = BOOK.map((r) => inverse(Number(r.pd) / 100));
		kept = Array.from({ length: 4000 }, () => {
			const shared = bell(next);
			const lost: Record<string, number> = {};
			BOOK.forEach((r, i) => {
				if (Math.sqrt(0.3) * shared + Math.sqrt(0.7) * bell(next) < bars[i]!)
					lost[String(r.id)] = Number(r.net) * 0.6;
			});
			return lost;
		});
		return kept;
	};
})();
const yearly = (rows: Rows) => {
	const ids = rows.map((r) => String(r.id));
	return YEARS().map((year) => ids.reduce((total, id) => total + (year[id] ?? 0), 0));
};
export const quantile = (sorted: readonly number[], q: number) =>
	sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;

/** What the book would gain or lose, in USD m. */
const shocked = (rows: Rows, { spread = 0, basis = 0, defaults = 0, recovery = 40 }: Args) => {
	const worst = new Set(
		BOOK.toSorted((a, b) => Number(b.spread) - Number(a.spread))
			.slice(0, Number(defaults))
			.map((r) => r.id),
	);
	return rows.map((r) => ({
		sector: r.sector!,
		pnl: worst.has(r.id)
			? -Number(r.net) * (1 - Number(recovery) / 100)
			: (Number(r.cs01) * Number(spread) * BETA[String(r.sector)]!) / 1000 -
				(Number(r.hedged) * Number(basis) * 3) / 10_000,
	}));
};

/** What moved net exposure in the week, in USD m. */
const week = (net: number) =>
	(
		[
			["New loans", 0.031],
			["Drawdowns", 0.012],
			["Repaid", -0.026],
			["Sold", -0.018],
			["New hedges", -0.022],
			["Hedges ended", 0.009],
		] as const
	).map(([label, share]) => [label, Math.round(net * share)] as const);

const TREATMENTS = ["CDS", "Credit-linked note", "Insurance"];
const covered = (r: Row) => TREATMENTS[(String(r.name).length + Number(r.tenor)) % 3]!;

const PEOPLE = ["Ada", "Tomas", "Ines", "Watcher"];
const STAGES = ["Proposed", "Checked", "With approver", "Ready", "Done"];
const WHAT = ["Buy protection", "Sell part", "Raise limit", "Extend hedge", "Reduce undrawn"];
const cards = () => {
	const next = seeded(77);
	return BOOK.filter((_, i) => i % 3 === 0).map((r, i) => {
		const stage = Math.min(4, Math.floor(next() * 5));
		const mismatch = stage < 3 && next() < 0.35;
		return {
			id: `card-${i}`,
			ref: r.id!,
			stage: STAGES[stage]!,
			title: WHAT[i % WHAT.length]!,
			about: r.name!,
			value: Math.round(Number(r.net) * (0.1 + next() * 0.3)),
			unit: "USD m",
			who: PEOPLE[i % PEOPLE.length]!,
			days: Math.floor(next() * 9),
			...(mismatch && { blocked: next() < 0.5 ? "Hedge ends before the loan" : "No quote from today" }),
		};
	});
};

const KINDS = ["Review due", "Maturity", "Hedge rolls", "Report"];
const dated = (): Rows => [
	...BOOK.map((r) => ({ id: `review:${r.id}`, ref: r.id!, date: r.review!, kind: KINDS[0]!, title: r.name! })),
	...BOOK.filter((r) => Number(r.tenor) === 1).map((r) => ({
		id: `maturity:${r.id}`,
		ref: r.id!,
		date: r.maturity!,
		kind: KINDS[1]!,
		title: r.name!,
	})),
	...BOOK.filter((r) => Number(r.hedged) > 0).map((r, i) => ({
		id: `roll:${r.id}`,
		ref: r.id!,
		date: dayAt(AS_OF, (i * 13) % 74),
		kind: KINDS[2]!,
		title: r.name!,
	})),
	...[0, 7, 14, 21, 28, 35].map((d) => ({
		id: `report:${d}`,
		date: dayAt(AS_OF, d),
		kind: KINDS[3]!,
		title: "Weekly risk report",
	})),
];

const field = (id: string, label: string, value: Json | undefined, more: Row = {}) => ({
	id,
	label,
	value: value ?? null,
	...more,
});

export const credit: Record<string, (args: Args) => Json> = {
	creditFilters: () =>
		[
			{ id: "sector", label: "Sector", options: Object.keys(NAMES) },
			{ id: "rating", label: "Rating", options: [...RATINGS] },
			{ id: "region", label: "Region", options: REGIONS },
		] satisfies Json,
	creditFigures: (args) => {
		const rows = held(args);
		if (rows.length === 0) return [];
		return [
			field("commitment", "Commitment", sum(rows, "commitment"), USD),
			field("net", "Net of hedges", sum(rows, "net"), USD),
			field("cs01", "CS01", sum(rows, "cs01"), { unit: "USD k per bp", kind: "number", signed: true }),
			field("loss", "Expected loss", sum(rows, "loss"), { ...USD, digits: 1 }),
			field("names", "Names", rows.length, { kind: "number" }),
		];
	},
	book: held,
	name: ({ id }) => {
		const r = BOOK.find((row) => row.id === id);
		if (!r) return null;
		return {
			id: r.id!,
			title: r.name!,
			subtitle: `${r.sector}, ${r.region}, rated ${r.rating}`,
			sections: [
				{
					title: "Exposure",
					fields: [
						field("commitment", "Commitment", r.commitment, USD),
						field("drawn", "Drawn", r.drawn, USD),
						field("hedged", "Hedged", r.hedged, USD),
						field("net", "Net of hedges", r.net, USD),
						field("limit", "Limit", r.limit, USD),
						field("maturity", "Maturity", r.maturity, { kind: "date" }),
					],
				},
				{
					title: "Risk",
					fields: [
						field("spread", "Spread", r.spread, { unit: "bp", kind: "number" }),
						field("move", "Week’s move", r.move, { unit: "bp", kind: "number", signed: true }),
						field("pd", "Default in a year", r.pd, { unit: "%", kind: "number", digits: 2 }),
						field("loss", "Expected loss", r.loss, { ...USD, digits: 2 }),
						field("cs01", "CS01", r.cs01, { unit: "USD k per bp", kind: "number", digits: 1, signed: true }),
						field("review", "Next review", r.review, { kind: "date" }),
					],
				},
			],
		};
	},

	/** Each figure with its last thirty days. */
	tiles: (args) => {
		const rows = held(args);
		const next = seeded(5);
		const now = sum(rows, "net");
		return Object.entries(MEASURES).map(([id, measure]) => {
			const end = sum(rows, id);
			let level = end;
			const trail = Array.from({ length: 30 }, () => {
				const was = level;
				level -= bell(next) * Math.abs(end) * 0.012 + end * 0.002;
				return round(was, 2);
			}).toReversed();
			// The bridge explains the same week, so both start from one number.
			if (id === "net") trail[24] = now - week(now).reduce((total, [, value]) => total + value, 0);
			return { id, ...measure, value: end, trail, change: round(end - trail.at(-6)!, 2), since: "in a week" };
		});
	},
	/** Net exposure a week ago, what moved it, and now. */
	bridge: (args) => {
		const now = sum(held(args), "net");
		const moves = week(now).map(([label, value]) => ({ id: label, label, value }));
		return [
			{ id: "start", label: "11 Dec", value: now - moves.reduce((a, m) => a + m.value, 0), total: true },
			...moves,
			{ id: "end", label: "18 Dec", value: now, total: true },
		];
	},
	/** What someone has to decide, most pressing first. */
	queue: (args) => {
		const rows = held(args);
		const over = rows.filter((r) => Number(r.commitment) > Number(r.limit));
		const wide = rows.filter((r) => Number(r.move) > 24);
		const late = rows.filter((r) => String(r.review) < AS_OF);
		return [
			...over.map((r) => ({
				id: `over:${r.id}`,
				ref: r.id!,
				kind: "Limit",
				urgent: true,
				title: `${r.name} is over its limit`,
				note: `${r.commitment} of ${r.limit} USD m`,
				from: "Limits, 07:00",
			})),
			...wide.map((r) => ({
				id: `wide:${r.id}`,
				ref: r.id!,
				kind: "Spread",
				title: `${r.name} widened ${r.move} bp in a week`,
				note: `Now ${r.spread} bp. Net exposure ${r.net} USD m`,
				from: "Watcher, 06:40",
			})),
			...late.map((r) => ({
				id: `late:${r.id}`,
				ref: r.id!,
				kind: "Review",
				title: `${r.name}’s review is late`,
				note: `It was due on ${String(r.review).slice(8)} December`,
				from: "Calendar",
			})),
			{
				id: "ask:1",
				ref: "alder-storage",
				kind: "Question",
				title: "Two quotes for Alder Storage disagree",
				note: "440 bp at 16:10 and 452 bp at 16:12. Which one should the review use?",
				from: "Watcher, 06:42",
			},
		];
	},

	limits: (args) =>
		held(args)
			.map((r) => ({ id: r.id!, label: r.name!, value: r.commitment!, limit: r.limit! }))
			.toSorted((a, b) => Number(b.value) / Number(b.limit) - Number(a.value) / Number(a.limit)),
	/** Each sector's share of net exposure, a quarter ago and now. */
	shares: (args) => {
		const rows = held(args);
		const all = sum(rows, "net") || 1;
		const next = seeded(12);
		const now = by(rows, "sector").map(([name, on]) => ({ name, now: (sum(on, "net") / all) * 100 }));
		const was = now.map((s) => s.now * (0.75 + next() * 0.5));
		const whole = was.reduce((a, b) => a + b, 0);
		return now.map((s, i) => ({
			id: s.name,
			label: s.name,
			from: round((was[i]! / whole) * 100, 1),
			to: round(s.now, 1),
		}));
	},
	/** The book added up by two columns, a row for each pair that holds something. */
	cross: ({ rows: down = "sector", columns: over = "rating", ...args }) =>
		by(held(args), String(down)).flatMap(([row, on]) =>
			by(on, String(over)).map(([column, cell]) => ({
				id: `${row}|${column}`,
				row,
				column,
				names: cell.length,
				...Object.fromEntries(Object.keys(MEASURES).map((m) => [m, round(sum(cell, m), 2)])),
			})),
		),
	/** How alike sectors' daily moves were. */
	alike: () => {
		const moves = by(HISTORY, "sector").map(([name, rows]) => ({
			name,
			moves: rows.slice(1).map((r, i) => Number(r.spread) - Number(rows[i]!.spread)),
		}));
		const like = (a: readonly number[], b: readonly number[]) => {
			const [ma, mb] = [a, b].map((v) => v.reduce((x, y) => x + y, 0) / v.length) as [number, number];
			const dot = (p: readonly number[], q: readonly number[], mp: number, mq: number) =>
				p.reduce((t, v, i) => t + (v - mp) * (q[i]! - mq), 0);
			return dot(a, b, ma, mb) / Math.sqrt(dot(a, a, ma, ma) * dot(b, b, mb, mb));
		};
		return moves.flatMap((a) =>
			moves.map((b) => ({
				id: `${a.name}|${b.name}`,
				row: a.name,
				column: b.name,
				like: round(like(a.moves, b.moves), 2),
			})),
		);
	},
	/** Of names rated so a year ago, the share rated so now. */
	migration: () => {
		const table = [
			[91, 8, 1, 0, 0, 0],
			[3, 88, 7, 1.5, 0.3, 0.2],
			[0, 5, 82, 10, 2, 1],
			[0, 0.5, 6, 80, 9, 4.5],
			[0, 0, 1, 12, 66, 21],
		];
		return table.flatMap((row, i) =>
			row.map((share, k) => ({
				id: `${RATINGS[i]}|${k}`,
				row: RATINGS[i]!,
				column: [...RATINGS, "Default"][k]!,
				share: share || null,
			})),
		);
	},

	days: () => DAYS,
	curve: ({ rating = "BB", date = AS_OF }) => {
		const at = (day: string, series: string) =>
			curveOf(String(rating), day).map((spread, i) => ({ id: `${series}:${i}`, series, tenor: TENORS[i]!, spread }));
		return [...at(String(date), date === AS_OF ? "18 Dec" : "Then"), ...(date === AS_OF ? [] : at(AS_OF, "18 Dec"))];
	},
	history: ({ sector }) => HISTORY.filter((r) => !sector || r.sector === sector),

	shock: (args) =>
		by(shocked(held(args), args), "sector").map(([sector, rows]) => ({
			id: sector,
			sector,
			pnl: round(sum(rows, "pnl"), 1),
		})),
	/** One lever at a time, both ways. */
	levers: (args) =>
		(
			[
				["Spreads ±100 bp", { spread: 100 }, { spread: -100 }],
				["Hedge basis ±50 bp", { basis: 50 }, { basis: -50 }],
				["Weakest 3 default, recover 20 or 60%", { defaults: 3, recovery: 20 }, { defaults: 3, recovery: 60 }],
				["Weakest name defaults, recover 20 or 60%", { defaults: 1, recovery: 20 }, { defaults: 1, recovery: 60 }],
			] as const
		).map(([label, a, b]) => {
			const pnl = (how: Args) => round(sum(shocked(held(args), how), "pnl"), 1);
			return { id: label, label, low: Math.min(pnl(a), pnl(b)), high: Math.max(pnl(a), pnl(b)) };
		}),
	shockGrid: (args) =>
		[0, 1, 2, 3, 5].flatMap((defaults) =>
			[-50, 0, 50, 100, 200, 300].map((spread) => ({
				id: `${defaults}|${spread}`,
				row: defaults === 0 ? "No default" : `${defaults} default${defaults === 1 ? "" : "s"}`,
				column: `${spread > 0 ? "+" : spread < 0 ? "−" : ""}${Math.abs(spread)} bp`,
				defaults,
				spread,
				pnl: round(sum(shocked(held(args), { defaults, spread }), "pnl"), 1),
			})),
		),

	losses: (args) => yearly(held(args)),
	lossBySector: (args) =>
		by(held(args), "sector").map(([sector, rows]) => {
			const sorted = yearly(rows).toSorted((a, b) => a - b);
			const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
			return {
				id: sector,
				label: sector,
				low: quantile(sorted, 0.05),
				value: round(mean, 1),
				high: quantile(sorted, 0.99),
			};
		}),
	/** Whose loss it is in the worst one in a hundred years. */
	tail: (args) => {
		const rows = held(args);
		const totals = yearly(rows).map((loss, i) => ({ loss, i }));
		const worst = totals.toSorted((a, b) => b.loss - a.loss).slice(0, 40);
		return rows
			.map((r) => ({
				id: r.id!,
				name: r.name!,
				share: round(worst.reduce((t, { i }) => t + (YEARS()[i]![String(r.id)] ?? 0), 0) / worst.length, 1),
			}))
			.toSorted((a, b) => b.share - a.share)
			.slice(0, 12);
	},

	/** Exposure from its sector, through what was done about it, to who bears it. */
	flows: (args) => {
		const rows = held(args);
		const links = by(rows, "sector").flatMap(([sector, on]) => [
			...by(
				on.filter((r) => Number(r.hedged) > 0).map((r) => ({ ...r, how: covered(r) })),
				"how",
			).map(([how, some]) => ({ from: sector, to: how, value: sum(some, "hedged") })),
			{ from: sector, to: "Kept", value: sum(on, "net") },
		]);
		const into = (to: string) => links.filter((l) => l.to === to).reduce((a, l) => a + l.value, 0);
		const bears: readonly (readonly [string, string, number])[] = [
			["CDS", "Dealers", 0.7],
			["CDS", "Clearing house", 0.3],
			["Credit-linked note", "Note investors", 1],
			["Insurance", "Insurers", 1],
			["Kept", "The bank", 1],
		];
		return [...links, ...bears.map(([from, to, share]) => ({ from, to, value: round(into(from) * share) }))].filter(
			(l) => l.value > 0,
		);
	},
	/** Loans and hedges by the year they end. */
	ladder: (args) =>
		by(held(args), "tenor")
			.toSorted(([a], [b]) => Number(a) - Number(b))
			.flatMap(([tenor, rows]) =>
				(
					[
						["Hedged to the end", sum(rows, "hedged") * (Number(tenor) > 5 ? 0.4 : 0.85)],
						["Hedge ends first", sum(rows, "hedged") * (Number(tenor) > 5 ? 0.6 : 0.15)],
						["Not hedged", sum(rows, "net")],
					] as const
				).map(([part, value]) => ({ id: `${tenor}:${part}`, at: `${tenor}y`, part, value: round(value) })),
			),
	options: () => ({
		options: [
			{ id: "cds", label: "Buy a CDS", note: "5 years, 118 USD m" },
			{ id: "sell", label: "Sell part of the loan", note: "118 USD m at 97.2" },
			{ id: "note", label: "Issue a note", note: "Basket of nine names" },
			{ id: "none", label: "Do nothing", note: "Review again in March" },
		],
		criteria: [
			{ id: "cost", label: "Cost in a year", unit: "USD m", kind: "number", digits: 1, better: "low" },
			{ id: "cut", label: "Loss it removes", unit: "USD m", kind: "number", better: "high" },
			{ id: "gap", label: "Left uncovered at the end", unit: "months", kind: "number", better: "low" },
			{ id: "days", label: "Time to do it", unit: "days", kind: "number", better: "low" },
			{ id: "client", label: "Client must agree", kind: "text" },
		],
		values: {
			cds: { cost: 3.4, cut: 71, gap: 7, days: 2, client: "No" },
			sell: { cost: 4.5, cut: 71, gap: 0, days: 21, client: "Yes" },
			note: { cost: 2.6, cut: 58, gap: 3, days: 60, client: "No" },
			none: { cost: 0, cut: 0, gap: 24, days: 0, client: "No" },
		},
	}),

	stages: () => STAGES,
	cards: (args) => cards().filter((c) => held(args).some((r) => r.id === c.ref)),
	steps: ({ id }) => {
		const card = cards().find((c) => c.id === id);
		if (!card) return [];
		const at = STAGES.indexOf(card.stage);
		const who = ["Watcher", "Ada", "Ines", "Tomas", "Operations"];
		const said = [
			"Found by the morning check",
			"Terms and maturity compared with the loan",
			"Needs a person who did not propose it",
			"Waits for a quote from today",
			"Booked and matched",
		];
		return STAGES.map((label, i) => ({
			id: label,
			label,
			state: i < at ? "done" : i > at ? "next" : card.blocked ? "stuck" : at === 4 ? "done" : "now",
			who: who[i]!,
			said: i === at && card.blocked ? card.blocked : said[i]!,
			...(i < at && { at: `${dayAt(AS_OF, i - at)}T1${i}:20:00Z` }),
		}));
	},
	/** What still lies ahead for one name, or for all. */
	ahead: (args) =>
		dated()
			.filter((d) => String(d.date) >= AS_OF && held(args).some((r) => r.id === d.ref))
			.toSorted((a, b) => String(a.date).localeCompare(String(b.date))),
	dated: (args) => dated().filter((d) => !d.ref || held(args).some((r) => r.id === d.ref)),
};
