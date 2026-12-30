/**
 * What the `world` key answers: a world's arcs, for a person to look around in. It is a page like any other, and each
 * tile on it asks this key for one part. It knows arcs, keys and links, and no subject.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { askAsync } from "arc-object/src/core/ask.ts";
import { keyInfo, kindOf } from "arc-object/src/core/find.ts";
import { type Json, RUNNERS } from "arc-object/src/core/runners.ts";
import { resolveBacking, type World } from "arc-object/src/core/world.ts";
import home from "./home.json" with { type: "json" };
import type { Page } from "./specs.ts";

export type Part = {
	readonly show?: "kinds" | "arcs" | "keys" | "answer" | "cites" | "lists" | "links" | "texts" | null;
	readonly kind?: string | null;
	/** The arc. Not `arc`, which is always the one that is asked: the kit. */
	readonly of?: string | null;
	readonly key?: string | null;
};
/** Left out until asked for by name: there are as many as there were asks. */
const RECORDS = ["receipt", "conversation", "kit", "backing", "bare arc", "home"];
/** The kit, its parts and its keys: there in every world, so they say nothing about this one. */
const OURS = new Set(["kit", ...Object.keys(home.keys)]);
const isKit = (id: string) => OURS.has(id) || id.startsWith("kit.");
const sortOf = (world: World, id: string) => (isKit(id) ? "kit" : kindOf(world, id));
const MOST = 2000;
/** Cites written out at once. */
const SAID = 300;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-/;

const ask = (show: string, args: Record<string, string> = {}) => ({
	arc: "kit",
	key: "world",
	args: { show, ...args },
});
const PAGE: Page = {
	title: "Arcs",
	full: true,
	layout: {
		columns: "minmax(300px, 1fr) 1fr",
		rows: "auto 2fr 2fr 2fr",
		areas: ["kinds kinds", "arcs keys", "arcs answer", "arcs cites"],
	},
	tiles: [
		{
			title: "Kind",
			component: "filters",
			area: "kinds",
			bare: true,
			ask: ask("kinds"),
			options: { filters: [{ id: "kind", label: "Kind" }] },
			sets: { kind: "kind" },
		},
		{
			title: "Arcs",
			component: "grid",
			area: "arcs",
			help: "One thing with an id that can be asked something. Receipts, conversations and what the kit brings are found by their kind",
			ask: ask("arcs", { kind: "$kind" }),
			options: {
				columns: [
					{ id: "id", label: "Arc" },
					{ id: "what", label: "What it is" },
					{ id: "kind", label: "Kind", hidden: true },
					{ id: "keys", label: "Questions", kind: "number", help: "How many questions it answers" },
					{ id: "cites", label: "Rests on", kind: "number", help: "How many others it names as its grounds" },
					{ id: "family", label: "Family", hidden: true },
					{ id: "group", label: "Group", hidden: true },
				],
				toolbar: true,
				groups: ["kind", "family", "group"],
				view: { groupBy: ["kind", "family", "group"] },
			},
			sets: { of: "id" },
		},
		{
			title: "What it can be asked",
			component: "grid",
			area: "keys",
			ask: ask("keys", { of: "$of" }),
			options: {
				columns: [
					{ id: "id", label: "Question" },
					{ id: "line", label: "What it answers" },
					{ id: "type", label: "Type" },
				],
			},
			sets: { key: "id" },
		},
		{
			title: "Answer",
			component: "text",
			area: "answer",
			ask: ask("answer", { of: "$of", key: "$key" }),
		},
		{
			title: "What it rests on, and why",
			component: "text",
			area: "cites",
			ask: ask("cites", { of: "$of", key: "$key" }),
		},
	],
};

function kinds(world: World) {
	const count = new Map<string, number>();
	for (const id of world.home.list({ limit: world.home.count() })) {
		const kind = sortOf(world, id);
		count.set(kind, (count.get(kind) ?? 0) + 1);
	}
	return [...count].sort().map(([kind, arcs]) => ({ id: kind, kind, arcs }));
}

/**
 * The levels an id's own spelling gives: `pass49:cost.md` is in the group pass49 of the family pass. A family is the
 * first word, so `paDrift` is with `pa:goal.md`. An id that is only a number has neither.
 */
export function levels(id: string): { family: string | null; group: string | null } {
	if (UUID.test(id)) return { family: null, group: null };
	const at = id.search(/[:./]/);
	const group = at > 0 ? id.slice(0, at) : null;
	return { family: /^(?:[a-z]+|[A-Z]+[a-z]*)/.exec(group ?? id)?.[0] ?? group, group };
}

function arcs(world: World, kind: string | null) {
	const out: ({ id: string; kind: string; what: string | null; keys: number; cites: number } & ReturnType<
		typeof levels
	>)[] = [];
	for (const id of world.home.list({ limit: world.home.count() })) {
		const is = sortOf(world, id);
		if (kind ? is !== kind : RECORDS.includes(is)) continue;
		out.push({
			id,
			kind: is,
			what: whatOf(world, id),
			keys: world.home.get(id)?.keys.length ?? 0,
			cites: world.links.out(id, "cites").length,
			...levels(id),
		});
	}
	// What a group is named after is in it: `kit` is with `kit.grid`.
	const groups = new Set(out.map((one) => one.group));
	for (const one of out) if (groups.has(one.id)) one.group = one.id;
	// A family of one is no family.
	const size = Map.groupBy(out, (one) => `${one.kind} ${one.family}`);
	for (const some of size.values()) if (some.length === 1) some[0]!.family = some[0]!.group = null;
	// What rests on something first, and ids that are no name last.
	const rank = (one: (typeof out)[number]) => (one.cites > 0 ? 0 : UUID.test(one.id) ? 2 : 1);
	return out.sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : 1)).slice(0, MOST);
}

/** What a markdown key says of an arc. Read as `find` reads a meaning: without a receipt. */
function said(world: World, id: string, key: string): string | undefined {
	const declared = world.home.key(key);
	const source = world.sources.read(key);
	const backing = declared?.backing && world.home.backing(declared.backing);
	if (declared?.type !== "markdown" || !backing || source === undefined) return undefined;
	const { python, harnesses, agentTimeoutMs } = world;
	try {
		return String(
			RUNNERS.markdown(
				source,
				id,
				{},
				{ backing: resolveBacking(world, backing), python, harnesses, agentTimeoutMs },
			),
		);
	} catch {
		return undefined; // no file for this arc
	}
}

function titleOfPage(world: World, id: string): string {
	try {
		const { location } = resolveBacking(world, world.home.backing("pages")!);
		return String(JSON.parse(readFileSync(join(location, `${id}.json`), "utf-8")).title).replaceAll("$", "one ");
	} catch {
		return id;
	}
}

/** The arc shown before one is pressed: the first with a text of its own. */
function first(world: World): string | null {
	const some = arcs(world, "arc");
	return (some.find((one) => one.what && one.id !== "work" && !one.what.startsWith("Page: ")) ?? some[0])?.id ?? null;
}

/** An arc in a line: the first one of its text that isn't only its id again. */
function whatOf(world: World, id: string): string | null {
	if (id === "work") return "What was sent to Arc from here, and what came of it";
	const listed = world.home.get(id)?.keys ?? [];
	if (listed.includes("page")) return `Page: ${titleOfPage(world, id)}`;
	const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
	for (const key of listed)
		for (const line of said(world, id, key)?.split("\n") ?? []) {
			const words = line
				.replace(/^[#>*\s-]+/, "")
				.replace(/[*`]/g, "")
				.trim();
			if (words && plain(words) !== plain(id)) return words.length > 160 ? `${words.slice(0, 159)}…` : words;
		}
	return null;
}

/** What an arc lists, or without one every key there is. */
function keys(world: World, arc: string | null) {
	const listed = arc ? (world.home.get(arc)?.keys ?? []) : world.home.keys();
	return listed.map((id) => {
		const { type, line, unavailable } = keyInfo(world, id);
		return { id, type, line: unavailable ? `${line} (${unavailable})` : line };
	});
}

type Change = { readonly note?: string; readonly links?: readonly (readonly [string, string, string])[] };
/** The reasons kept with the changes that made the links, where this world keeps changes. Read as `find` reads a meaning: without a receipt. */
function reasons(world: World): Map<string, string> {
	const out = new Map<string, string>();
	const declared = world.home.key("change");
	const source = world.sources.read("change");
	const backing = declared?.backing && world.home.backing(declared.backing);
	if (declared?.type !== "markdown" || !backing || source === undefined) return out;
	const { python, harnesses, agentTimeoutMs } = world;
	const context = { backing: resolveBacking(world, backing), python, harnesses, agentTimeoutMs };
	// In order, so that the last word on a link is the one that stays.
	for (const id of world.home.list({ key: "change", limit: world.home.count() }).sort()) {
		let change: Change;
		try {
			change = JSON.parse(String(RUNNERS.markdown(source, id, {}, context)));
		} catch {
			continue; // a change that can't be read explains nothing
		}
		for (const [from, kind, to] of change.links ?? [])
			if (kind === "cites" && change.note) out.set(`${from} ${to}`, change.note);
	}
	return out;
}

/** What an arc and the key pressed on it cite. Without either, every cite there is. */
function cites(world: World, arc: string | null, key: string | null): string {
	const why = reasons(world);
	const from = [...new Set([key, arc].filter((id) => id !== null))];
	const rows =
		from.length > 0
			? from.flatMap((id) => world.links.out(id, "cites").map((to) => ({ from: id, to })))
			: (world.links.db
					.prepare(`select "from", "to" from links where kind = 'cites' order by 1, 2 limit ${MOST}`)
					.all() as { from: string; to: string }[]);
	if (rows.length === 0) return from.length > 0 ? "It cites nothing." : "Nothing here cites anything.";
	const by = Map.groupBy(rows.slice(0, SAID), (row) => row.from);
	const said = [...by].map(([id, some]) =>
		[
			`**${id}** cites`,
			"",
			...some.map(
				({ to }) => `- \`${to}\`: ${why.get(`${id} ${to}`)?.replace(/\s*\n\s*/g, " ") ?? "no reason is recorded"}`,
			),
		].join("\n"),
	);
	return [...said, ...(rows.length > SAID ? [`The first ${SAID} of ${rows.length}.`] : [])].join("\n\n");
}

const cell = (value: unknown) =>
	(value !== null && typeof value === "object" ? JSON.stringify(value) : String(value ?? "–"))
		.replace(/\s*\n\s*/g, " ")
		.replaceAll("|", "\\|")
		.slice(0, 200);
/** An answer as something to read: text as it is, rows as a table, the rest as JSON. */
export function readable(value: Json): string {
	if (typeof value === "string") return value.slice(0, 20_000);
	const rows = Array.isArray(value) ? value : [];
	const isRows =
		rows.length > 0 && rows.every((row) => row !== null && typeof row === "object" && !Array.isArray(row));
	if (!isRows) return `\`\`\`json\n${JSON.stringify(value, null, 2).slice(0, 20_000)}\n\`\`\``;
	const some = rows.slice(0, 50) as Record<string, Json>[];
	const columns = [...new Set(some.flatMap((row) => Object.keys(row)))];
	const line = (cells: readonly string[]) => `| ${cells.join(" | ")} |`;
	return [
		...(rows.length > some.length ? [`The first ${some.length} of ${rows.length}.`, ""] : []),
		line(columns.map(cell)),
		line(columns.map(() => "---")),
		...some.map((row) => line(columns.map((column) => cell(row[column])))),
	].join("\n");
}

/** Every arc with the keys it lists: what tells whose arc it is, where many share one home. Only what `arcs` leaves in. */
function lists(world: World): { id: string; keys: readonly string[] }[] {
	return world.home
		.list({ limit: world.home.count() })
		.filter((id) => kindOf(world, id) === "arc")
		.map((id) => ({ id, keys: world.home.get(id)?.keys ?? [] }));
}

/**
 * The text of every arc that lists one of these markdown keys, named with commas between, for a key to look through. Read as `find` reads a
 * meaning: without a receipt, as nobody has asked these arcs anything yet.
 */
function texts(world: World, some: string | null): { id: string; key: string; text: string }[] {
	return (some ?? "").split(",").flatMap((name) => {
		const key = name.trim();
		return world.home.list({ key, limit: world.home.count() }).flatMap((id) => {
			const text = said(world, id, key);
			return text === undefined ? [] : [{ id, key, text }];
		});
	});
}

/** Every link there is, of every kind, receipts left out. Not capped as `cites` is: it is for a key to count, not to read. */
function links(world: World): unknown[] {
	const all = world.links.db.prepare(`select "from", kind, "to" from links order by 1, 2, 3`).all() as {
		from: string;
		kind: string;
		to: string;
	}[];
	return all.filter((one) => !one.from.startsWith("receipt.") && !one.to.startsWith("receipt."));
}

async function answer(world: World, arc: string | null, key: string | null): Promise<string> {
	const id = arc ?? (key ? world.home.list({ key, limit: 1 })[0] : first(world));
	if (!id) return "";
	const listed = world.home.get(id)?.keys ?? [];
	// Without a key of its own, what an arc says about itself: its first text.
	const asked = key && listed.includes(key) ? key : listed.find((one) => said(world, id, one) !== undefined);
	if (!asked) return `**${id}**`;
	const head = `**${id} · ${asked}**\n\n`;
	if (world.home.key(asked)?.type === "agent") return `${head}An agent answers this, so it has to be sent.`;
	const { value, status, receipt } = await askAsync(world, id, asked);
	if (status !== "ok") return head + (receipt.error ?? `It answered nothing: ${status}`);
	return head + readable(value);
}

export async function parts(world: World, { show, kind = null, of: arc = null, key = null }: Part): Promise<unknown> {
	switch (show ?? "page") {
		case "page":
			return PAGE;
		case "kinds":
			return kinds(world);
		case "arcs":
			return arcs(world, kind);
		case "keys":
			return keys(world, arc ?? first(world));
		case "answer":
			return answer(world, arc, key);
		case "cites":
			return cites(world, arc, key);
		case "lists":
			return lists(world);
		case "texts":
			return texts(world, key);
		case "links":
			return links(world);
		default:
			throw new Error(`show: there is no ${show}. There are kinds, arcs, keys, answer, cites, lists, links, texts`);
	}
}
