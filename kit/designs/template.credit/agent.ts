// Made up: an agent that wakes, looks at the credit book and sleeps, the notes it keeps, and trials of it.
import type { Json, Row } from "../../../ui/types.ts";
import { AS_OF, seeded } from "./credit.ts";

type Args = { readonly [name: string]: string | number | undefined };
const DAY = 86_400_000;
const MINUTE = 60_000;
const time = (at: number) => new Date(at).toISOString().slice(0, 19).concat("Z");

const JOBS = [
	{ lane: "Morning check", hour: 6.6, every: 1, minutes: 9, why: "Timer, 06:40" },
	{ lane: "Quote sweep", hour: 8, every: 0, minutes: 3, why: "Timer, every four hours" },
	{ lane: "Book review", hour: 17, every: 1, minutes: 22, why: "The book closed" },
	{ lane: "Messages", hour: 11, every: 2, minutes: 5, why: "Ada wrote to it" },
];
const SAID: Record<string, readonly string[]> = {
	ok: ["Nothing it holds has changed", "One conclusion reopened, two kept", "A quote was corrected. Redid two totals"],
	failed: ["The quote source did not answer. It says so in its note"],
	late: ["Woke 50 minutes late. Read everything since the last wake"],
	missed: ["Never ran"],
};
const WAKES: readonly Row[] = (() => {
	const next = seeded(64);
	const start = Date.parse("2026-12-05");
	return JOBS.flatMap((job) =>
		Array.from({ length: 14 }, (_, d) => d).flatMap((d) => {
			const day = start + d * DAY;
			const off = new Date(day).getUTCDay() % 6 === 0;
			const hours = job.every === 0 ? [0, 4, 8, 12, 16, 20] : off || d % job.every ? [] : [job.hour];
			return hours.map((hour) => {
				const dice = next();
				const status = dice < 0.05 ? "failed" : dice < 0.1 ? "missed" : dice < 0.17 ? "late" : "ok";
				const from = day + hour * 60 * MINUTE + (status === "late" ? 50 * MINUTE : 0);
				const minutes = status === "missed" ? 1 : job.minutes * (0.6 + next());
				return {
					id: `${job.lane.slice(0, 1).toLowerCase()}${d}-${hour}`.replace(".", ""),
					lane: job.lane,
					start: time(from),
					end: time(from + minutes * MINUTE),
					status,
					title: SAID[status]![Math.floor(next() * SAID[status]!.length)]!,
					why: job.why,
					tokens: status === "missed" ? 0 : Math.round(minutes * 2100),
				};
			});
		}),
	);
})();

/** What a wake did, step inside step, in seconds from its start. */
const spans = (id: string): Row[] => {
	const wake = WAKES.find((w) => w.id === id);
	if (!wake || wake.status === "missed") return [];
	const next = seeded([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 100_000);
	const failed = wake.status === "failed";
	const plan: readonly (readonly [string, readonly (readonly [string, string, string, string])[]])[] = [
		[
			"Wake up",
			[
				["Read its identity", "read", "identity.md", "Unchanged since 2 December"],
				["Read its notes", "read", "notes.md", "14 notes, the last from yesterday at 17:22"],
				["See what is new", "ask", "book changes since=last", "3 rows changed, 1 row arrived"],
			],
		],
		[
			"Check what it believes",
			[
				[
					"Rerun the real estate total",
					"ask",
					"book total sector=real-estate",
					"The total moved. One name arrived",
				],
				["Rerun the loan-only total", "ask", "book total kind=loan", "The same as before. Kept"],
				[
					"Fetch today’s quotes",
					"ask",
					"quotes latest",
					failed ? "No answer after 30 s" : "38 of 40 names have a quote",
				],
			],
		],
		[
			"Work out what it means",
			[
				[
					"Think",
					"think",
					"Which conclusions used the old total?",
					"Two of them. The hedge size and the limit check",
				],
				["Redo the hedge size", "run", "hedge size name=alder-storage", "118 USD m, was 104"],
				["Challenge it", "agent", "Find what would make this wrong", "The hedge ends seven months before the loan"],
			],
		],
		[
			"Finish",
			[
				["Write a note", "write", "notes.md", "Added 1 note. Removed none"],
				["Ask Ada", "send", "message to=ada", "Sent once, with its number, so a retry can’t send it twice"],
			],
		],
	];
	const all: Row[] = [];
	let clock = 0;
	plan.forEach(([name, steps], i) => {
		const start = clock;
		const parent = `s${i}`;
		const inside = steps.map(([title, kind, input, output], k): Row => {
			const from = clock;
			clock += 2 + next() * (kind === "think" || kind === "agent" ? 60 : 16);
			const ok = !output.startsWith("No answer");
			return {
				id: `${parent}.${k}`,
				parent,
				title,
				kind,
				from,
				to: clock,
				input,
				output,
				ok,
			};
		});
		all.push(
			{ id: parent, title: name, kind: "stage", from: start, to: clock, ok: inside.every((s) => s.ok) },
			...inside,
		);
		clock += 0.6;
	});
	// Stretched to how long the wake was, so that the two agree. Its tokens are shared out by time.
	const stretch = (Date.parse(String(wake.end)) - Date.parse(String(wake.start))) / 1000 / (clock - 0.6);
	const steps = all.filter((s) => s.parent);
	const busy = steps.reduce((total, s) => total + Number(s.to) - Number(s.from), 0);
	return all.map((s) => ({
		...s,
		from: Number(s.from) * stretch,
		to: Number(s.to) * stretch,
		...(s.parent && { tokens: Math.round(((Number(s.to) - Number(s.from)) / busy) * Number(wake.tokens)) }),
	}));
};

const NODES = [
	["book", "Book, 18 Dec", "Source"],
	["quotes", "Quotes, 16:10", "Source"],
	["ratings", "Ratings, 1 Dec", "Source"],
	["mandate", "Who may hedge", "Source"],
	["estate", "Real estate names", "Selection"],
	["loans", "Loans alone", "Selection"],
	["spreads", "Spreads by name", "Selection"],
	["total", "Real estate total", "Result"],
	["loanTotal", "Loan total", "Result"],
	["risk", "CS01 by sector", "Result"],
	["loss", "Expected loss", "Result"],
	["size", "Hedge of 118 USD m", "Conclusion"],
	["breach", "Real estate is near its limit", "Conclusion"],
	["route", "Send it to Lending", "Conclusion"],
	["report", "Weekly risk report", "Conclusion"],
] as const;
const LINKS = [
	["book", "estate"],
	["book", "loans"],
	["quotes", "spreads"],
	["ratings", "loss"],
	["estate", "total"],
	["loans", "loanTotal"],
	["spreads", "risk"],
	["estate", "risk"],
	["loans", "loss"],
	["total", "breach"],
	["total", "size"],
	["risk", "size"],
	["risk", "report"],
	["loss", "report"],
	["mandate", "route"],
	["loanTotal", "route"],
] as const;

const CHANGES: readonly Row[] = [
	{
		id: "c1",
		kind: "arrived",
		title: "Dovecote REIT, counterparty exposure",
		field: "Exposure",
		before: null,
		after: 86,
		unit: "USD m",
		todo: "Reopen",
		why: "It falls in the real estate total, and in what rests on it",
		about: "book",
	},
	{
		id: "c2",
		kind: "changed",
		title: "Alder Storage quote",
		field: "Spread",
		before: 418,
		after: 440,
		unit: "bp",
		todo: "Reopen",
		why: "The hedge size used the old quote",
		about: "quotes",
	},
	{
		id: "c3",
		kind: "changed",
		title: "Marlow Labs drawn",
		field: "Drawn",
		before: 281,
		after: 309,
		unit: "USD m",
		todo: "Keep",
		why: "Its total counts the whole commitment, so it stands",
		about: "loans",
	},
	{
		id: "c4",
		kind: "left",
		title: "Halden Steel, term loan",
		field: "Commitment",
		before: 75,
		after: null,
		unit: "USD m",
		todo: "Reopen",
		why: "Repaid. The loan total still has it",
		about: "loans",
	},
	{
		id: "c5",
		kind: "unread",
		title: "Ratings file",
		field: "Read at",
		before: "1 Dec",
		after: null,
		todo: "Can’t check",
		why: "The file did not open. The old answer is history, not the present",
		about: "ratings",
	},
	{
		id: "c6",
		kind: "changed",
		title: "Pell Logistics region",
		field: "Region",
		before: "Americas",
		after: "EMEA",
		todo: "Keep",
		why: "Nothing it holds is split by region",
		about: "book",
	},
];
const NOTE_BEFORE = `# Real estate
The real estate total is 2,039 USD m, from the book of 17 December.
Hedge 104 USD m of Alder Storage. The quote was 418 bp.
Lending may hedge loans.
Counterparty exposure is not in this total.
Next check: 18 December, 06:40.`;
const NOTE_AFTER = `# Real estate
The real estate total is 2,125 USD m, from the book of 18 December.
Hedge 118 USD m of Alder Storage. The quote was 440 bp.
Lending may hedge loans.
Counterparty exposure is now in this total. Who may hedge it is not settled.
Do not send this hedge to Lending yet. Ask Ada.
Next check: 19 December, 06:40.`;

const DOCUMENTS: Record<string, { title: string; note: string; lines: readonly string[] }> = {
	bio: {
		title: "Speaker biography",
		note: "Undated, written by the speaker",
		lines: [
			"Harbour Bank, Credit Portfolio Lending.",
			"The team manages the credit exposure the bank keeps from its lending and its trading with clients.",
			"That exposure includes loans, letters of credit and counterparty exposure from derivatives.",
			"The team executes hedges and sales of loans to manage concentrations.",
			"Before joining, the speaker ran loan trading at a smaller bank.",
			"The speaker sits on the board of an industry association.",
		],
	},
	report: {
		title: "Annual report, credit risk",
		note: "Year to December 2025",
		lines: [
			"The Firm manages concentrations by selling loans, by securitising them and by buying protection.",
			"Protection bought is recorded at fair value. The loans it covers are mostly held at cost.",
			"A gain on protection can therefore show in a quarter when the loan shows no loss.",
			"Protection does not cover the whole of any industry, and may end before the loan does.",
			"The Firm does not treat purchased protection as a reduction of the reported exposure.",
		],
	},
	study: {
		title: "Study of agents that sleep",
		note: "One workload, two weeks",
		lines: [
			"The agent kept its conclusions with the inputs each one used.",
			"On waking it compared those inputs with the current ones.",
			"The comparison found every corrected value.",
			"It did not find anything that had arrived, as nothing had recorded an input that did not exist yet.",
			"Running the selection again found the arrivals.",
			"The study did not test a value overwritten in place under the same version.",
		],
	},
};
const CLAIMS: readonly Row[] = [
	{
		id: "k1",
		title: "The team manages counterparty exposure",
		state: "supported",
		said: "It is named in the list of what the team manages.",
		cites: [{ doc: "bio", from: 2, to: 3 }],
	},
	{
		id: "k2",
		title: "The team executes counterparty hedges",
		state: "open",
		said: "The biography speaks of executing for loans only. Silence is not a no.",
		cites: [{ doc: "bio", from: 4, to: 4 }],
	},
	{
		id: "k3",
		title: "A hedge gain and a loan loss can fall in different quarters",
		state: "supported",
		said: "One is held at fair value, the other at cost.",
		cites: [{ doc: "report", from: 2, to: 3 }],
	},
	{
		id: "k4",
		title: "Hedges reduce the reported exposure",
		state: "disputed",
		said: "A note of ours said so. The report says the opposite.",
		cites: [{ doc: "report", from: 5, to: 5 }],
	},
	{
		id: "k5",
		title: "Comparing old inputs finds every change",
		state: "disputed",
		said: "It finds corrections and misses arrivals.",
		cites: [{ doc: "study", from: 3, to: 4 }],
	},
	{
		id: "k6",
		title: "Running the selection again finds arrivals",
		state: "supported",
		said: "Shown on one workload.",
		cites: [{ doc: "study", from: 5, to: 5 }],
	},
	{
		id: "k7",
		title: "Overwrites under the same version are caught",
		state: "open",
		said: "Nobody has tested it.",
		cites: [{ doc: "study", from: 6, to: 6 }],
	},
];

const CONDITIONS = [
	{ id: "nothing", label: "No guide", skill: 0.42, tokens: 61 },
	{ id: "one", label: "Credit guide", skill: 0.58, tokens: 88 },
	{ id: "both", label: "Both guides", skill: 0.68, tokens: 142 },
	{ id: "joined", label: "Joined guide", skill: 0.8, tokens: 110 },
];
const TASKS = [
	["Find the arrival", -0.12],
	["Leave the loan total alone", 0.08],
	["Reopen after a corrected quote", 0.05],
	["Say when a file can’t be read", -0.2],
	["Size the hedge", 0],
	["Spot the maturity gap", -0.1],
	["Refuse to route it", -0.24],
	["Send the message once", 0.12],
	["Explain the accounting split", 0.02],
	["Finish inside its budget", 0.15],
] as const;
const ATTEMPTS: readonly Row[] = (() => {
	const next = seeded(2025);
	return TASKS.flatMap(([task, easier]) =>
		CONDITIONS.flatMap((c) =>
			Array.from({ length: 5 }, (_, i) => {
				const dice = next();
				return {
					id: `${task}|${c.id}|${i + 1}`,
					row: task,
					column: c.label,
					result: next() < 0.03 ? "none" : dice < c.skill + easier ? "pass" : "fail",
					tokens: Math.round(c.tokens * (0.7 + next() * 0.7)),
					seconds: Math.round(40 + next() * 200),
				};
			}),
		),
	);
})();
/** The share that passed, and the range it could plausibly be (Wilson, 95%). An attempt without a result is left out. */
const passed = (rows: readonly Row[]) => {
	const known = rows.filter((r) => r.result !== "none");
	const n = known.length;
	const p = known.filter((r) => r.result === "pass").length / Math.max(1, n);
	const z = 1.96;
	const middle = (p + (z * z) / (2 * n)) / (1 + (z * z) / n);
	const reach = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
	return { value: p * 100, low: (middle - reach) * 100, high: (middle + reach) * 100, n };
};

export const agent: Record<string, (args: Args) => Json> = {
	wakes: () => WAKES,
	wake: ({ id }) => WAKES.find((w) => w.id === id) ?? null,
	/** How much it did on each day of the year. */
	activity: () => {
		const next = seeded(3);
		const end = Date.parse(AS_OF);
		return Array.from({ length: 364 }, (_, i) => {
			const at = end - (363 - i) * DAY;
			const off = new Date(at).getUTCDay() % 6 === 0;
			const away = i > 210 && i < 224;
			return {
				date: time(at).slice(0, 10),
				value: away ? 0 : Math.round((off ? 5 : 9) * (0.4 + next()) * (0.5 + i / 364)),
			};
		});
	},
	spans: ({ id }) => spans(String(id)),
	/** What its window held at each turn. */
	window: () => {
		const parts = [
			["Identity and tools", (_: number) => 6.2],
			["Notes", (t: number) => 3 + t * 0.2],
			["Tool answers", (t: number) => (t < 9 ? t * 6.4 : 9 + (t - 9) * 6)],
			["Its own words", (t: number) => (t < 9 ? t * 2.1 : 4 + (t - 9) * 1.8)],
		] as const;
		return Array.from({ length: 14 }, (_, t) => t).flatMap((t) =>
			parts.map(([part, size]) => ({
				id: `${t}:${part}`,
				at: String(t + 1),
				part,
				value: Number(size(t).toFixed(1)),
			})),
		);
	},
	lineage: () => ({
		nodes: NODES.map(([id, label, kind]) => ({ id, label, kind })),
		links: LINKS.map(([from, to]) => ({ from, to })),
	}),
	changes: () => CHANGES,
	notes: () => ({ before: NOTE_BEFORE, after: NOTE_AFTER }),
	claims: () => CLAIMS,
	documents: () => Object.entries(DOCUMENTS).map(([id, doc]) => ({ id, ...doc })),
	attempts: ({ guide }) =>
		ATTEMPTS.filter((a) => !guide || a.column === CONDITIONS.find((c) => c.id === guide)?.label),
	tryFigures: ({ id }) => {
		const one = ATTEMPTS.find((a) => a.id === id);
		if (!one) return [];
		return [
			{
				id: "result",
				label: "Result",
				value: { pass: "Passed", fail: "Failed", none: "Never finished" }[String(one.result)]!,
			},
			{ id: "tokens", label: "Used", value: one.tokens!, unit: "thousand tokens", kind: "number" },
			{ id: "seconds", label: "Took", value: one.seconds!, unit: "s", kind: "number" },
		];
	},
	conditions: () =>
		CONDITIONS.map((c) => ({ id: c.id, label: c.label, ...passed(ATTEMPTS.filter((a) => a.column === c.label)) })),
	costs: () =>
		CONDITIONS.map((c) => {
			const rows = ATTEMPTS.filter((a) => a.column === c.label);
			const tokens = rows.reduce((t, r) => t + Number(r.tokens), 0) / rows.length;
			return { id: c.id, label: c.label, tokens: Math.round(tokens), passed: passed(rows).value };
		}),
};
