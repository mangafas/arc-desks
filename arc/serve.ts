/**
 * Arc in its own process, for a host that can't block: one JSON request per
 * line on stdin, one answer per line on stdout. The host says who asks and in
 * which session, so a receipt carries both.
 *
 *   {n, do: "ask", arc, key, args?, source?, who, session?, askId?}
 *   {n, do: "show", receipt}      a receipt with what it kept; leaves no receipt
 *   {n, do: "again", receipt, …}  the same ask once more
 *   {n, do: "decide", decision}  what a person says of a script (scripts.ts). The host makes sure it is one
 *   {n, do: "send", …}            starts a run and answers at once with it; see work.ts for `stop`, `reply` and the rest
 *
 * Without `n`, a line it writes by itself: {changed: run | null}, when a run or a reply did.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { type Answer, askAsync } from "arc-object/src/core/ask.ts";
import { legendLine } from "arc-object/src/core/find.ts";
import { isId } from "arc-object/src/core/home.ts";
import type { Args, Json } from "arc-object/src/core/runners.ts";
import { closeWorld, declare, type World } from "arc-object/src/core/world.ts";
import { ownPython } from "./python.ts";
import { directory, entry, rooms } from "./rooms.ts";
import { type Decision, decide } from "./scripts.ts";
import { install } from "./shipped.ts";
import { type Reply, type Run, type RunState, type Sent, Work } from "./work.ts";
import { open, ROOT, shipped, syncRoam, syncScripts } from "./world.ts";

export interface Caller {
	/** Who asks: a person, or a session's agent. */
	who: string;
	/** The conversation this ask happens in. */
	session?: string;
	askId?: string;
	/** Ends it. A model stops too. */
	signal?: AbortSignal;
}

export interface Shown {
	receipt: string;
	arc: string;
	key: string;
	/** What the key means, its first line, as the key says it now. */
	line: string;
	args: Json;
	status: string;
	value: Json;
	error: string | null;
	at: string;
	ms: number;
	variant: string | null;
	askedBy: string | null;
	/** Arcs named in the value, each with the keys it lists: what can be asked next. */
	next: Record<string, string[]>;
}

const MAX_NEXT = 200;

/** Exact arc ids in a value. */
function next(world: World, value: Json): Record<string, string[]> {
	const out: Record<string, string[]> = {};
	let n = 0;
	const visit = (v: Json): void => {
		if (n >= MAX_NEXT) return;
		if (typeof v === "string") {
			if (Object.hasOwn(out, v) || !isId(v)) return;
			const arc = world.home.get(v);
			if (arc) {
				out[v] = arc.keys;
				n++;
			}
		} else if (v && typeof v === "object") Object.values(v).forEach(visit);
	};
	visit(value);
	return out;
}

export function show(world: World, id: string): Shown {
	const row = world.receipts.db.prepare("select * from receipts where id = ?").get(id) as
		| Record<string, string | number | null>
		| undefined;
	if (!row) throw new Error(`unknown receipt: ${id}`);
	const value = row.value === null ? null : (JSON.parse(row.value as string) as Json);
	const subject = world.home.get(row.arc as string);
	return {
		receipt: id,
		arc: row.arc as string,
		key: row.key as string,
		line: legendLine(world, row.key as string),
		args: row.args === null ? null : (JSON.parse(row.args as string) as Json),
		status: row.status as string,
		value,
		error: row.error as string | null,
		at: row.at as string,
		ms: row.ms as number,
		variant: row.variant as string | null,
		askedBy: world.links.out(id, "askedBy")[0] ?? null,
		next: { ...(subject ? { [subject.id]: subject.keys } : {}), ...next(world, value) },
	};
}

/** Only sqlite source is confined to its arc. Other types run with this machine's permissions, so a caller can't bring their own. */
function refuseUnconfined(world: World, key: string, source: string | undefined): void {
	if (source !== undefined && world.home.key(key)?.type !== "sqlite")
		throw new Error(`only a sqlite key takes your own source here: ${key}`);
}

export async function asked(
	world: World,
	arc: string,
	key: string,
	args: Args,
	source: string | undefined,
	caller: Caller,
): Promise<Shown> {
	refuseUnconfined(world, key, source);
	const { who, session, askId, signal } = caller;
	world.home.transaction(() => {
		world.home.ensure(who);
		if (session && world.home.ensure(session)) world.home.setKeys(session, ["asked"]);
	});
	const { receipt }: Answer = await askAsync(world, arc, key, args, { source, askId, signal, during: session });
	world.home.transaction(() => {
		const have = world.home.get(receipt.id)!.keys;
		if (!have.includes("askedBy")) world.home.setKeys(receipt.id, [...have, "askedBy"]);
	});
	world.links.link(receipt.id, "askedBy", who);
	return show(world, receipt.id);
}

type Request = {
	n: number;
	room?: string;
	creating?: boolean;
	by?: string;
	do: string;
	arc: string;
	key: string;
	args?: Args;
	source?: string;
	receipt: string;
	run: string;
	state: RunState;
	sent: Sent;
	reply: Omit<Reply, "id" | "at">;
	decision: Decision;
} & Caller;

/** The runs of a world, each one-off one an ask like any other: by who sent it, with its receipt. */
export const openWork = (world: World, tell: (run?: Run) => void): Work =>
	new Work(
		world,
		async ({ id, arc, key, who }, args, signal) =>
			asked(world, arc!, key!, args, undefined, { who, askId: id, signal }),
		tell,
	);

export async function answer(world: World, r: Partial<Request> & { do: string }, work?: Work): Promise<unknown> {
	if (r.do === "rooms") return rooms(world);
	if (r.do === "room") return entry(world, r.room!) ?? null;
	if (r.do === "decide") {
		const { name, say } = r.decision!;
		if (say === "approve" && shipped(name)) throw new Error(`There is a key called ${name} already`);
		const draft = decide(world, r.decision!);
		syncScripts(world);
		return draft;
	}
	if (!r.room) return answered(world, r as Request, work);
	const desk = entry(world, r.room);
	if (!r.creating && !desk) throw new Error("Unknown desk session");
	if (r.key === "saveDesk" && desk && r.args?.id !== desk.id) throw new Error("Use the desk in this session");
	const scoped = openServed(directory(world, r.room), world.dataDir);
	try {
		const result = await answered(scoped, r as Request, undefined);
		return { ...(result as Shown), room: r.room };
	} finally {
		closeWorld(scoped);
	}
}

/** What changes something everyone has. Never sent as a run or asked once more by itself, and others are told. */
const CHANGES = ["present", "saveDesk", "publishDesk", "saveSetup", "proposeScript"];
const deskChange = (key?: string | null) => CHANGES.includes(key ?? "");
/** Those of them that say who did it. The host knows, and the caller can't say otherwise. */
const signed = (key: string) => deskChange(key) && key !== "saveDesk";

async function answered(world: World, r: Request, work: Work | undefined): Promise<unknown> {
	const at = () => {
		if (!work) throw new Error("nothing can be sent from here");
		return work;
	};
	switch (r.do) {
		case "send":
			if (r.sent.kind === "once" && deskChange(r.sent.key)) throw new Error("Cannot send a desk change as a run");
			// It would need arc-object's command and the Pi CLI's sign-in, and a released copy has neither.
			if (r.sent.kind === "once" && process.env.ARC_RELEASED)
				throw new Error(
					"One-off runs are not in this version of Arc. Start a conversation instead: it uses your model.",
				);
			return at().send(r.sent);
		case "stop":
			return at().stop(r.run);
		case "run":
			return at().run(r.run) ?? null;
		case "lasting":
			return at().lasting();
		case "state":
			return at().state(r.run, r.state) ?? null;
		case "reply":
			return at().reply(r.reply);
		case "unreply":
			return at().unreply(r.run, r.who);
		case "ask":
			return asked(
				world,
				r.arc,
				// The kit's `receipts` was called `evidence`, a name a world may want for its own. The composer still asks for it.
				r.arc === "kit" && r.key === "evidence" ? "receipts" : r.key,
				signed(r.key) ? { ...r.args, who: r.who, by: r.by ?? r.who } : (r.args ?? {}),
				r.source,
				r,
			);
		case "show":
			return show(world, r.receipt);
		case "again": {
			const was = show(world, r.receipt);
			if (deskChange(was.key)) throw new Error("Cannot replay a desk change");
			const source = was.variant ? world.sources.read(was.variant) : undefined;
			return asked(world, was.arc, was.key, (was.args ?? {}) as Args, source, r);
		}
		default:
			throw new Error(`unknown request: ${r.do}`);
	}
}

export function openServed(dataDir?: string, library?: string): World {
	const world = open(dataDir);
	// What every receipt here can be asked, whatever world this is.
	declare(world, {
		keys: { asked: { type: "graph", backing: "links" }, askedBy: { type: "graph", backing: "links" } },
	});
	syncRoam(world, undefined, library);
	return world;
}

/** A released copy starts with no world and maybe no Python. */
async function prepare(place: string): Promise<void> {
	for (const folder of ["keys", "pages"]) mkdirSync(join(place, folder), { recursive: true });
	const home = join(place, "home.json");
	if (!existsSync(home)) writeFileSync(home, '{ "backings": {}, "keys": {}, "populations": {} }\n');
	await install(join(ROOT, "credit"), place); // before Python, as it says which packages it needs
	process.env.ARC_PYTHON ??= await ownPython(place);
}

/** One desk of invented data to look at first. Made once, so one that is taken away stays away. */
async function sample(world: World, place: string): Promise<void> {
	const made = join(place, "data", "sampled");
	if (existsSync(made)) return;
	const garden = { id: "sample", name: "Sample: garden", base: 0, template: "kit.template.garden" };
	const { status } = await asked(world, "kit", "saveDesk", garden, undefined, { who: "server" });
	if (status === "ok") writeFileSync(made, "");
}

if (import.meta.main) {
	process.env.ARC_SERVED = "1"; // a key that needs this process to answer meanwhile can only refuse
	const place = process.env.ARC_RELEASED ? process.env.ARC_WORLD : undefined;
	if (place) await prepare(place);
	const world = openServed();
	if (place) await sample(world, place);
	const write = (line: object) => process.stdout.write(`${JSON.stringify(line)}\n`);
	const work = openWork(world, (run) => write({ changed: run ?? null }));
	const lines = createInterface({ input: process.stdin });
	lines.on("line", async (line) => {
		const r = JSON.parse(line) as Request;
		let out: object;
		try {
			const ok = await answer(world, r, work);
			if (r.do === "decide" || (r.do === "ask" && deskChange(r.key) && (ok as Shown).status === "ok"))
				write({ changed: null });
			out = { n: r.n, ok };
		} catch (error) {
			out = { n: r.n, error: error instanceof Error ? error.message : String(error) };
		}
		write(out);
	});
	lines.on("close", () => {
		work.close();
		closeWorld(world);
		process.exit(0);
	});
}
