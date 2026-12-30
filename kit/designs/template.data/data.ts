// Where the data of an invented ferry company comes from, what is made of it, and every row. The rows are made up from a
// fixed seed. Everything said about them, each count, delay and control, is worked out from the rows themselves.
import { type Answered, answer, type Query, type Table } from "../../../ui/table-rows.ts";
import type { Row } from "../../../ui/types.ts";

type Args = { readonly part?: string; readonly id?: string; readonly of?: string; readonly rows?: Query };
const DAYS = Array.from({ length: 61 }, (_, i) => new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10));
const TODAY = DAYS.at(-1)!;
const between = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
let seed = 7;
/** 0 to 1, the same in every run. */
const chance = () => {
	seed = (seed * 48_271) % 2_147_483_647;
	return seed / 2_147_483_647;
};
const some = (low: number, high: number, digits = 0) => Number((low + chance() * (high - low)).toFixed(digits));

const ferry = [
	["skua", "Skua", 180, 2009],
	["tern", "Tern", 180, 2011],
	["gannet", "Gannet", 260, 2018],
	["petrel", "Petrel", 90, 2003],
].map(
	([id, name, seats, built]) =>
		({ id, name, seats, built }) as { id: string; name: string; seats: number; built: number },
);
const route = [
	["east", "East Pier to Holm", 35, 14.5],
	["west", "West Quay to Sand Island", 55, 21],
	["night", "East Pier to Sand Island, night", 70, 24],
].map(
	([id, name, minutes, fare]) =>
		({ id, name, minutes, fare }) as { id: string; name: string; minutes: number; fare: number },
);
const times = [
	["east", "07:00", "skua"],
	["east", "12:30", "tern"],
	["east", "17:45", "skua"],
	["west", "08:15", "gannet"],
	["west", "16:00", "gannet"],
	["night", "21:30", "petrel"],
] as const;
const timetable = times.map(([route, leaves, ferry], i) => ({ id: `T${i + 1}`, route, leaves, ferry }));
const crew = ["A. Holt", "B. Rask", "C. Lund", "D. Moen", "E. Dahl", "F. Berg", "G. Vik"].map((name, i) => ({
	id: `C${i + 1}`,
	name,
	job: i % 3 === 0 ? "Master" : i % 3 === 1 ? "Mate" : "Engineer",
	ferry: ferry[i % 4]!.id,
	phone: null,
}));
const repair = Array.from({ length: 23 }, (_, i) => {
	const opened = DAYS[some(0, 55)]!;
	const days = some(0, 9);
	return {
		id: `R${i + 1}`,
		ferry: ferry[some(0, 3)]!.id,
		part: ["Ramp", "Engine", "Radar", "Door", "Pump"][some(0, 4)]!,
		opened,
		closed: between(opened, TODAY) > days ? DAYS[DAYS.indexOf(opened) + days]! : null,
	};
});
const weather = DAYS.flatMap((day) =>
	["06:00", "12:00", "18:00"].map((time) => ({
		at: `${day}T${time}`,
		wind: some(2, 21, 1),
		wave: some(0.2, 3.4, 1),
		file: `weather-${day}.json`,
	})),
);
weather.splice(40, 0, weather[39]!, weather[38]!); // sent twice
const tide = DAYS.filter((day) => day !== "2026-11-12").map((day) => ({
	day,
	high: some(2.1, 3.9, 2),
	low: some(0.2, 1.1, 2),
	file: `tides-${day.slice(0, 7)}.csv`,
}));
const holiday = [
	{ day: "2026-10-12", name: "Harvest week", file: "holidays.csv" },
	{ day: "2026-11-01", name: "All Saints", file: "holidays.csv" },
	{ day: "2026-11-27", name: "Winter fair", file: "holidays.csv" },
];
const fuel = DAYS.filter((_, i) => i % 7 === 0).map((day) => ({
	day,
	price: some(0.78, 0.94, 3),
	file: `fuel-${day}.pdf`,
}));
const crossing = DAYS.flatMap((day) =>
	timetable.map(({ route, leaves, ferry }, i) => ({
		id: `X${day.slice(5).replace("-", "")}-${i + 1}`,
		day,
		route,
		ferry,
		leaves,
		late: Math.max(0, some(-9, 22)),
	})),
);
const position = crossing
	.filter(({ day }) => day <= DAYS.at(-3)!)
	.flatMap(({ id, day, leaves, ferry }) =>
		[0, 1, 2, 3].map((n) => ({
			crossing: id,
			ferry,
			at: `${day}T${leaves}`,
			mark: n + 1,
			speed: some(6, 18, 1),
			file: `ships-${day}.csv`,
		})),
	);
const ticket = crossing.flatMap(({ id, day }) =>
	["Adult", "Child", "Car"].map((kind) => ({
		id: `${id}-${kind.toLowerCase()}`,
		crossing: id,
		day,
		kind,
		sold: some(4, kind === "Adult" ? 90 : 24),
		file: `tickets-${day}.csv`,
	})),
);
for (const i of [212, 601, 877]) ticket[i] = { ...ticket[i]!, crossing: "unknown" };

const sum = (rows: readonly number[]) => rows.reduce((a, b) => a + b, 0);
const mean = (rows: readonly number[]) => (rows.length > 0 ? sum(rows) / rows.length : 0);
const known = new Set(crossing.map(({ id }) => id));
const load = crossing.map((x) => {
	const sold = sum(ticket.filter((t) => t.crossing === x.id && t.kind !== "Car").map((t) => t.sold));
	return { crossing: x.id, day: x.day, route: x.route, sold, seats: ferry.find((f) => f.id === x.ferry)!.seats };
});
const delay = DAYS.map((day) => {
	const that = crossing.filter((x) => x.day === day);
	return {
		day,
		crossings: that.length,
		late: that.filter((x) => x.late > 5).length,
		minutes: Number(mean(that.map((x) => x.late)).toFixed(1)),
		wind: Math.max(...weather.filter((w) => w.at.startsWith(day)).map((w) => w.wind)),
		tide: tide.find((t) => t.day === day)?.high ?? null,
	};
});
const cost = DAYS.map((day) => {
	const { price } = fuel.findLast((f) => f.day <= day)!;
	const litres = sum(
		crossing.filter((x) => x.day === day).map((x) => route.find((r) => r.id === x.route)!.minutes * 9),
	);
	return { day, litres, price, spent: Number((litres * price).toFixed(2)) };
});
const demand = route.flatMap(({ id }) =>
	[1, 2, 3, 4, 5, 6, 7].map((ahead) => {
		const day = new Date(Date.parse(TODAY) + ahead * 86_400_000).toISOString().slice(0, 10);
		const same = load.filter((l) => l.route === id && between(l.day, day) % 7 === 0);
		return { made: TODAY, day, route: id, expected: Math.round(mean(same.map((l) => l.sold))) };
	}),
);

const text = (id: string, label: string, help?: string) => ({ id, label, ...(help && { help }) });
const amount = (id: string, label: string, unit?: string, digits = 0, help?: string) => ({
	id,
	label,
	kind: "number" as const,
	digits,
	...(unit && { unit }),
	...(help && { help }),
});
const date = (id: string, label: string) => ({ id, label, kind: "date" as const });
const time = (id: string, label: string) => ({ id, label, kind: "time" as const });
const file = text("file", "File", "The file the row was read from");
const newest = (column: string) => ({ column, desc: true });

type Held = Omit<Table, "rows"> & { readonly holds: readonly Row[] };
const TABLES: readonly Held[] = [
	{
		id: "crossing",
		label: "Crossings",
		group: "Sailing",
		mark: "made",
		holds: crossing,
		sort: newest("day"),
		columns: [
			date("day", "Day"),
			text("route", "Route"),
			text("ferry", "Ferry"),
			text("leaves", "Leaves"),
			amount("late", "Late", "min", 0, "Minutes after the timetable, from the ship positions"),
			text("id", "Crossing"),
		],
		links: [
			{ column: "route", table: "route", to: "id" },
			{ column: "ferry", table: "ferry", to: "id" },
		],
	},
	{
		id: "delay_day",
		label: "Delays by day",
		group: "Sailing",
		mark: "made",
		holds: delay,
		sort: newest("day"),
		columns: [
			date("day", "Day"),
			amount("crossings", "Crossings"),
			amount("late", "Late", undefined, 0, "More than 5 minutes after the timetable"),
			amount("minutes", "Average", "min", 1),
			amount("wind", "Most wind", "m/s", 1),
			amount("tide", "High water", "m", 2),
		],
	},
	{
		id: "position",
		label: "Ship positions",
		group: "Sailing",
		mark: "real",
		holds: position,
		sort: newest("at"),
		columns: [
			time("at", "Time"),
			text("crossing", "Crossing"),
			text("ferry", "Ferry"),
			amount("mark", "Buoy"),
			amount("speed", "Speed", "knots", 1),
			file,
		],
		links: [
			{ column: "crossing", table: "crossing", to: "id" },
			{ column: "ferry", table: "ferry", to: "id" },
		],
	},
	{
		id: "timetable",
		label: "Timetable",
		group: "Sailing",
		mark: "own",
		holds: timetable,
		columns: [text("id", "Line"), text("route", "Route"), text("leaves", "Leaves"), text("ferry", "Ferry")],
		links: [
			{ column: "route", table: "route", to: "id" },
			{ column: "ferry", table: "ferry", to: "id" },
		],
	},
	{
		id: "route",
		label: "Routes",
		group: "Sailing",
		mark: "own",
		holds: route,
		columns: [
			text("id", "Route"),
			text("name", "Name"),
			amount("minutes", "Takes", "min"),
			amount("fare", "Adult fare", "€", 2),
		],
	},
	{
		id: "ticket",
		label: "Tickets sold",
		group: "Passengers",
		mark: "real",
		holds: ticket,
		sort: newest("day"),
		columns: [
			date("day", "Day"),
			text("crossing", "Crossing"),
			text("kind", "Ticket"),
			amount("sold", "Sold"),
			text("id", "Sale"),
			file,
		],
		links: [{ column: "crossing", table: "crossing", to: "id" }],
	},
	{
		id: "load",
		label: "Seats taken",
		group: "Passengers",
		mark: "made",
		holds: load,
		sort: newest("day"),
		columns: [
			date("day", "Day"),
			text("route", "Route"),
			amount("sold", "Taken"),
			amount("seats", "Seats"),
			text("crossing", "Crossing"),
		],
		links: [
			{ column: "crossing", table: "crossing", to: "id" },
			{ column: "route", table: "route", to: "id" },
		],
	},
	{
		id: "demand",
		label: "Expected passengers",
		group: "Passengers",
		mark: "made",
		holds: demand,
		columns: [
			date("day", "Day"),
			text("route", "Route"),
			amount("expected", "Expected", undefined, 0, "The average of the same weekday so far"),
			date("made", "Made on"),
		],
		links: [{ column: "route", table: "route", to: "id" }],
	},
	{
		id: "holiday",
		label: "Holidays",
		group: "Passengers",
		mark: "real",
		holds: holiday,
		columns: [date("day", "Day"), text("name", "Name"), file],
	},
	{
		id: "ferry",
		label: "Ferries",
		group: "Fleet",
		mark: "own",
		holds: ferry,
		columns: [text("id", "Ferry"), text("name", "Name"), amount("seats", "Seats"), text("built", "Built")],
	},
	{
		id: "repair",
		label: "Repairs",
		group: "Fleet",
		mark: "own",
		holds: repair,
		sort: newest("opened"),
		columns: [
			date("opened", "Opened"),
			date("closed", "Closed"),
			text("ferry", "Ferry"),
			text("part", "Part"),
			text("id", "Repair"),
		],
		links: [{ column: "ferry", table: "ferry", to: "id" }],
	},
	{
		id: "crew",
		label: "Crew",
		group: "Fleet",
		mark: "own",
		holds: crew,
		columns: [
			text("name", "Name"),
			text("job", "Job"),
			text("ferry", "Ferry"),
			{ ...text("phone", "Phone"), restricted: true },
			text("id", "Number"),
		],
		links: [{ column: "ferry", table: "ferry", to: "id" }],
	},
	{
		id: "fuel_price",
		label: "Fuel prices",
		group: "Money",
		mark: "real",
		holds: fuel,
		sort: newest("day"),
		columns: [date("day", "Day"), amount("price", "Price", "€ a litre", 3), file],
	},
	{
		id: "cost_day",
		label: "Fuel cost by day",
		group: "Money",
		mark: "made",
		holds: cost,
		sort: newest("day"),
		columns: [
			date("day", "Day"),
			amount("litres", "Used", "litres"),
			amount("price", "Price", "€ a litre", 3),
			amount("spent", "Cost", "€", 2),
		],
	},
	{
		id: "weather",
		label: "Weather",
		group: "Sea",
		mark: "real",
		holds: weather,
		sort: newest("at"),
		columns: [time("at", "Time"), amount("wind", "Wind", "m/s", 1), amount("wave", "Waves", "m", 1), file],
	},
	{
		id: "tide",
		label: "Tides",
		group: "Sea",
		mark: "real",
		holds: tide,
		sort: newest("day"),
		columns: [date("day", "Day"), amount("high", "High water", "m", 2), amount("low", "Low water", "m", 2), file],
	},
];
const tableOf = (id: string) => TABLES.find((table) => table.id === id)!;

type Source = {
	readonly id: string;
	readonly label: string;
	readonly method: string;
	readonly signIn: string;
	/** null where nobody has written down what may be done with it. */
	readonly terms: string | null;
	readonly fetched: string | null;
	readonly failed: number;
	readonly feeds: readonly (readonly [name: string, address: string, table: string, size: number])[];
};
const SOURCES: readonly Source[] = [
	{
		id: "ships",
		label: "Ship positions",
		method: "API",
		signIn: "Key",
		terms: "Own use only",
		fetched: DAYS.at(-3)!,
		failed: 2,
		feeds: [["Positions, by crossing", "/v2/tracks", "position", 41]],
	},
	{
		id: "machines",
		label: "Ticket machines",
		method: "Nightly file",
		signIn: "Password",
		terms: "Own data",
		fetched: TODAY,
		failed: 0,
		feeds: [["Sales, by day", "/export/sales", "ticket", 18]],
	},
	{
		id: "weatherOffice",
		label: "Weather office",
		method: "API",
		signIn: "None",
		terms: "Public",
		fetched: TODAY,
		failed: 0,
		feeds: [["Observations", "/obs/holm", "weather", 6]],
	},
	{
		id: "tideGauge",
		label: "Tide gauge",
		method: "File download",
		signIn: "None",
		terms: "Public",
		fetched: TODAY,
		failed: 1,
		feeds: [["High and low water", "/gauges/holm.csv", "tide", 2]],
	},
	{
		id: "supplier",
		label: "Fuel supplier",
		method: "E-mail",
		signIn: "None",
		terms: null,
		fetched: "2026-11-26",
		failed: 0,
		feeds: [["Weekly price", "prices@supplier", "fuel_price", 88]],
	},
	{
		id: "calendar",
		label: "Holiday calendar",
		method: "File download",
		signIn: "None",
		terms: null,
		fetched: "2026-10-01",
		failed: 0,
		feeds: [["Public holidays", "/2026.csv", "holiday", 1]],
	},
	{
		id: "office",
		label: "The ferry office",
		method: "Typed in",
		signIn: "Staff",
		terms: "Own data",
		fetched: null,
		failed: 0,
		feeds: [],
	},
];

type Kind = {
	readonly id: string;
	readonly label: string;
	readonly part: "outside" | "own" | "made";
	readonly from: readonly string[];
	readonly table: string;
	/** The column with its day, and whether every day has to have some. */
	readonly dated?: string;
	readonly daily?: boolean;
	/** What makes two rows the same. */
	readonly same?: string;
};
const kind = (part: Kind["part"], table: string, from: string, more: Partial<Kind> = {}): Kind => ({
	id: table,
	label: tableOf(table).label,
	part,
	from: from.split(" "),
	table,
	...more,
});
const KINDS: readonly Kind[] = [
	kind("outside", "position", "ships", { dated: "at", daily: true }),
	kind("outside", "ticket", "machines", { dated: "day", daily: true, same: "id" }),
	kind("outside", "weather", "weatherOffice", { dated: "at", daily: true, same: "at" }),
	kind("outside", "tide", "tideGauge", { dated: "day", daily: true, same: "day" }),
	kind("outside", "fuel_price", "supplier", { dated: "day", same: "day" }),
	kind("outside", "holiday", "calendar", { dated: "day", same: "day" }),
	kind("own", "timetable", "office", { same: "id" }),
	kind("own", "route", "office", { same: "id" }),
	kind("own", "ferry", "office", { same: "id" }),
	kind("own", "crew", "office", { same: "id" }),
	kind("own", "repair", "office", { dated: "opened", same: "id" }),
	kind("made", "crossing", "timetable position", { dated: "day", daily: true, same: "id" }),
	kind("made", "load", "ticket crossing ferry", { dated: "day", daily: true, same: "crossing" }),
	kind("made", "delay_day", "crossing weather tide", { dated: "day", daily: true, same: "day" }),
	kind("made", "cost_day", "fuel_price crossing route", { dated: "day", daily: true, same: "day" }),
	kind("made", "demand", "load holiday", { dated: "day" }),
];
const PARTS = { outside: "Outside data", own: "Own records", made: "Worked out" };
const rowsOf = (id: string) => tableOf(id).holds;
const dayOf = (row: Row, { dated }: Kind) => (dated ? String(row[dated]).slice(0, 10) : undefined);
const daysOf = (one: Kind) => new Set(rowsOf(one.table).map((row) => dayOf(row, one)!));

/** Something that has to be true of the rows, of one type of data or of several. `wrong` are those of which it isn't. */
type Control = {
	readonly id: string;
	readonly says: string;
	readonly word: string;
	readonly on: readonly {
		readonly type: string;
		readonly checked: number;
		readonly wrong: readonly Row[];
	}[];
};
const repeated = (one: Kind) => {
	const seen = new Set<unknown>();
	return rowsOf(one.table).filter((row) => seen.size === seen.add(row[one.same!]).size);
};
const newestOf = (one: Kind) => [...daysOf(one)].toSorted().at(-1)!;
function controls(): readonly Control[] {
	const daily = KINDS.filter((one) => one.daily);
	const missing = (one: Kind) => {
		const [there, last] = [daysOf(one), newestOf(one)];
		return DAYS.filter((day) => day <= last && !there.has(day)).map((day) => ({
			day,
			note: "No row for this day",
		}));
	};
	const late = (one: Kind) => {
		const old = between(newestOf(one), TODAY);
		return old > 1 ? [{ day: newestOf(one), note: `The newest row, ${old} days old` }] : [];
	};
	const sold = sum(ticket.filter((t) => known.has(t.crossing) && t.kind !== "Car").map((t) => t.sold));
	const taken = sum(load.map((l) => l.sold));
	return [
		{
			id: "days",
			says: "There are rows for every day",
			word: "Days missing",
			on: daily.map((one) => ({ type: one.id, checked: DAYS.length, wrong: missing(one) })),
		},
		{
			id: "late",
			says: "The newest row is no older than a day",
			word: "Late",
			on: daily
				.filter((one) => one.part === "outside")
				.map((one) => ({ type: one.id, checked: 1, wrong: late(one) })),
		},
		{
			id: "once",
			says: "No row is there twice",
			word: "Repeated",
			on: KINDS.filter((one) => one.same).map((one) => ({
				type: one.id,
				checked: rowsOf(one.table).length,
				wrong: repeated(one),
			})),
		},
		{
			id: "crossing",
			says: "Every ticket is for a crossing that sailed",
			word: "No crossing",
			on: [{ type: "ticket", checked: ticket.length, wrong: ticket.filter((t) => !known.has(t.crossing)) }],
		},
		{
			id: "seats",
			says: "No crossing has more passengers than seats",
			word: "Over full",
			on: [{ type: "load", checked: load.length, wrong: load.filter((l) => l.sold > l.seats) }],
		},
		{
			id: "sum",
			says: "Seats taken add up to the tickets sold",
			word: "Doesn’t add up",
			on: [
				{
					type: "load",
					checked: load.length,
					wrong: sold === taken ? [] : [{ note: `${taken} taken, ${sold} sold` }],
				},
			],
		},
		{
			id: "past",
			says: "Expected passengers rest only on days before",
			word: "Looks ahead",
			on: [{ type: "demand", checked: demand.length, wrong: demand.filter((d) => d.made >= d.day) }],
		},
	];
}
const isBad = (control: Control) => control.on.some(({ wrong }) => wrong.length > 0);
/** What failed, one for each type of data it failed in. */
const failed = () =>
	controls().flatMap(({ id, says, word, on }) =>
		on.filter(({ wrong }) => wrong.length > 0).map((one) => ({ ...one, id: `${id}.${one.type}`, says, word })),
	);
const label = (id: string) => [...KINDS, ...SOURCES].find((one) => one.id === id)!.label;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** What rests on something, all the way. */
const reached = (id: string): ReadonlySet<string> => {
	const found = new Set([id]);
	for (const at of found) for (const one of KINDS) if (one.from.includes(at)) found.add(one.id);
	return new Set([...found].filter((one) => one !== id));
};
const files = ({ feeds }: Source) => new Set(feeds.flatMap(([, , table]) => rowsOf(table).map((row) => row.file)));
const outside = SOURCES.filter((source) => source.feeds.length > 0);
const troubles = () =>
	SOURCES.flatMap((source) => [
		...(source.terms === null
			? [
					{
						id: `${source.id}.terms`,
						source,
						kind: "Terms",
						title: "Terms of use not recorded",
						note: "Ask them, and write it down",
					},
				]
			: []),
		...(source.failed > 0
			? [
					{
						id: `${source.id}.failed`,
						source,
						kind: "Fetch",
						title: `${plural(source.failed, "fetch", "fetches")} failed`,
						note: "Since 1 October",
					},
				]
			: []),
	]);

const VIEWS: Readonly<Record<string, (args: Args) => unknown>> = {
	note: ({ of }) =>
		of === "sources"
			? `${outside.length} outside, ${SOURCES.length - outside.length} inside`
			: of === "flow"
				? `${KINDS.length} types of data`
				: `${TABLES.length} tables`,
	figures: () => {
		const all = outside.flatMap((source) => [...files(source)]);
		const recorded = SOURCES.filter((source) => source.terms !== null).length;
		const traced = outside.flatMap(({ feeds }) => feeds.flatMap(([, , table]) => rowsOf(table)));
		return [
			{ id: "sources", label: "Sources", value: SOURCES.length, note: `${outside.length} outside`, kind: "number" },
			{ id: "files", label: "Files held", value: all.length, kind: "number" },
			{
				id: "traced",
				label: "Rows with a file",
				value: Math.round((traced.filter((row) => row.file).length / traced.length) * 100),
				unit: "%",
				kind: "number",
				help: "Outside rows that say which file they were read from",
			},
			{
				id: "terms",
				label: "Terms recorded",
				value: recorded,
				note: `of ${SOURCES.length}`,
				kind: "number",
				flag: recorded < SOURCES.length,
			},
			{
				id: "open",
				label: "Exceptions open",
				value: troubles().length,
				kind: "number",
				flag: troubles().length > 0,
			},
		];
	},
	sources: () =>
		SOURCES.map((source) => {
			const own = KINDS.filter((one) => one.from.includes(source.id));
			return {
				id: source.id,
				source: source.label,
				mark: source.feeds.length > 0 ? "real" : "own",
				method: source.method,
				signIn: source.signIn,
				terms: source.terms ?? "Not recorded",
				noTerms: source.terms === null,
				files: source.feeds.length > 0 ? files(source).size : null,
				fetched: source.fetched,
				rows: sum(own.map((one) => rowsOf(one.table).length)),
				reaches: reached(source.id).size,
				failed: source.failed,
				anyFailed: source.failed > 0,
			};
		}),
	feeds: () =>
		outside.flatMap((source) =>
			source.feeds.map(([name, address, table, size]) => ({
				id: `${source.id} ${table}`,
				source: source.label,
				feed: name,
				address,
				files: files(source).size,
				size: files(source).size * size,
				fetched: source.fetched,
				fills: tableOf(table).label,
				table,
			})),
		),
	troubles: () => troubles().map(({ source, ...one }) => ({ ...one, from: source.label })),
	missing: () =>
		[
			["Swell buoy, open sea", "Asks for a contract"],
			["Train arrivals at East Pier", "There is a page, and no file or API"],
		]
			.map(([name, why]) => `**${name}**\n\n${why}`)
			.join("\n\n"),
	boxes: () => {
		const bad = failed();
		const box = (part: Kind["part"]) => {
			const those = KINDS.filter((one) => one.part === part);
			const open = bad.filter((c) => those.some((one) => one.id === c.type)).length;
			return {
				id: part,
				label: PARTS[part],
				value: sum(those.map((one) => rowsOf(one.table).length)),
				note: `rows, ${plural(those.length, "type")}${open > 0 ? `, ${open} open` : ""}`,
				kind: "number",
				part,
			};
		};
		const all = controls();
		return [
			{
				id: "sources",
				label: "Sources",
				value: sum(outside.map((s) => files(s).size)),
				note: `files, ${plural(outside.length, "source")}`,
				kind: "number",
				part: null,
			},
			box("outside"),
			box("own"),
			box("made"),
			{
				id: "controls",
				label: "Controls passed",
				value: all.filter((c) => !isBad(c)).length,
				note: `of ${all.length}`,
				kind: "number",
				flag: bad.length > 0,
				part: null,
			},
		];
	},
	register: ({ part }) => {
		const all = controls();
		return KINDS.filter((one) => !part || one.part === part).map((one) => {
			const rows = rowsOf(one.table);
			const days = one.dated ? [...daysOf(one)].toSorted() : [];
			const last = days.at(-1) ?? null;
			const own = all.flatMap((c) => c.on.filter(({ type }) => type === one.id));
			const open = own.filter(({ wrong }) => wrong.length > 0);
			const again = one.same ? repeated(one).length : null;
			const old = one.part === "outside" && one.daily && last ? between(last, TODAY) : null;
			return {
				id: one.id,
				table: one.table,
				type: one.label,
				part: PARTS[one.part],
				mark: tableOf(one.table).mark,
				from: one.from.map(label).join(", "),
				rows: rows.length,
				last,
				complete: one.daily ? Math.round((days.length / DAYS.length) * 1000) / 10 : null,
				gaps: one.daily === true && days.length < DAYS.length,
				repeated: again,
				again: (again ?? 0) > 0,
				traced:
					one.part === "outside" ? Math.round((rows.filter((row) => row.file).length / rows.length) * 100) : null,
				delay: old,
				late: (old ?? 0) > 1,
				controls: own.length,
				open: open.length,
				any: open.length > 0,
			};
		});
	},
	exceptions: () =>
		failed().map((c) => ({
			id: c.id,
			kind: c.word,
			title: `${label(c.type)}: ${c.word.toLowerCase()}`,
			note: c.says,
			from: plural(c.wrong.length, "row"),
		})),
	exceptionRows: ({ id }) => {
		const one = failed().find((c) => c.id === id) ?? failed()[0];
		return (one?.wrong ?? []).map((row, i) => ({
			id: `${i}`,
			type: label(one!.type),
			day: String(row.day ?? row.at ?? "").slice(0, 10) || null,
			row: row.id ?? row.crossing ?? row.at ?? null,
			why: row.note ?? one!.word,
		}));
	},
	controls: () =>
		controls()
			.toSorted((a, b) => Number(isBad(b)) - Number(isBad(a)))
			.map((c) => ({
				id: c.id,
				control: c.says,
				types: c.on.length,
				checked: sum(c.on.map(({ checked }) => checked)),
				wrong: sum(c.on.map(({ wrong }) => wrong.length)),
				result: isBad(c) ? "Failed" : "Passed",
				failed: isBad(c),
			})),
	run: () => {
		const [all, bad] = [controls().length, controls().filter(isBad).length];
		return { said: `${all} controls ran, ${bad} failed`, run: `${all - bad} of ${all} passed` };
	},
	map: () => {
		const bad = failed();
		const word = (id: string) => bad.find((c) => c.type === id)?.word ?? null;
		return {
			sources: SOURCES.map(({ id, label }) => ({ id, label })),
			stops: KINDS.map(({ id, label, table }) => ({
				id,
				label,
				table,
				type: id,
				rows: rowsOf(table).length,
				trouble: word(id),
			})),
			links: KINDS.flatMap((one) => one.from.map((from) => ({ from, to: one.id }))),
			arrivals: KINDS.filter((one) => one.dated && one.id !== "demand").flatMap((one) =>
				[...Map.groupBy(rowsOf(one.table), (row) => dayOf(row, one)!)].map(([date, some]) => ({
					date,
					stop: one.id,
					rows: some.length,
					source: one.part === "made" ? null : one.from[0]!,
				})),
			),
		};
	},
	tables: ({ rows }): readonly Table[] | Answered => {
		if (!rows) return TABLES.map(({ holds, ...table }) => ({ ...table, rows: holds.length }));
		const table = TABLES.find((one) => one.id === rows.table);
		if (!table) throw new Error(`There is no table ${rows.table}`);
		return answer(table.holds, { ...rows, limit: Math.min(rows.limit, 5000) });
	},
};

export function illustrate(view: string, args: Args): unknown {
	if (!Object.hasOwn(VIEWS, view)) throw new Error("Unknown view of the data");
	return VIEWS[view]!(args);
}
