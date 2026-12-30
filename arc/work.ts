/**
 * What was sent off and what came of it: runs, and the replies people saved. A receipt says what an ask answered, once
 * it has. A run is there from the moment it is sent, says whose it is and what it is about, and ends in a receipt
 * (`once`) or stays open as a conversation (`lasting`). The keys `workRuns`, `workAsks` and `workReplies` read this.
 */
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { receiptId } from "arc-object/src/core/receipts.ts";
import type { Args, Json } from "arc-object/src/core/runners.ts";
import type { World } from "arc-object/src/core/world.ts";

export type RunKind = "once" | "lasting";
export type RunState = "waiting" | "running" | "idle" | "done" | "failed" | "stopped";
export type Run = {
	readonly id: string;
	readonly kind: RunKind;
	readonly state: RunState;
	readonly title: string;
	readonly text: string;
	/** The id of what it is about, such as a request. The desk's own: nothing here knows what it names. */
	readonly about: string | null;
	/** Who sent it, by name, and as an arc. */
	readonly by: string;
	readonly who: string;
	/** The conversation it was sent from, when an agent sent it: that one is told how it ended. */
	readonly sentFrom: string | null;
	readonly arc: string | null;
	readonly key: string | null;
	readonly receipt: string | null;
	readonly session: string | null;
	readonly answer: string | null;
	readonly error: string | null;
	readonly at: string;
	readonly ended: string | null;
};
export type Sent = Pick<Run, "kind" | "text" | "by" | "who"> &
	Partial<Pick<Run, "title" | "about" | "sentFrom" | "arc" | "key" | "session">> & { readonly args?: Args };
export type Reply = {
	readonly id: string;
	readonly about: string;
	readonly answer: string | null;
	readonly text: string | null;
	readonly by: string;
	readonly who: string;
	readonly at: string;
};

/** How many one-off runs work at once. The rest wait their turn: each is a model at work. */
const AT_ONCE = 4;
export const DEFAULT = { arc: "work", key: "workAnswer" } as const;
const OVER: readonly RunState[] = ["done", "failed", "stopped"];
const now = () => new Date().toISOString();

type Asks = (
	run: Run,
	args: Args,
	signal: AbortSignal,
) => Promise<{ status: string; value: Json; error: string | null }>;

export class Work {
	readonly #db: DatabaseSync;
	readonly #asks: Asks;
	/** Told of every change, with the run that changed. */
	readonly #tell: (run?: Run) => void;
	readonly #going = new Map<string, AbortController>();
	readonly #queue: { readonly id: string; readonly args: Args }[] = [];

	constructor(world: World, asks: Asks, tell: (run?: Run) => void) {
		this.#asks = asks;
		this.#tell = tell;
		this.#db = new DatabaseSync(join(world.dataDir, "work.sqlite3"), { timeout: 5000 });
		this.#db.exec(`
			pragma journal_mode = wal;
			create table if not exists runs (
				id text primary key, kind text not null, state text not null, title text not null, text text not null,
				about text, "by" text not null, who text not null, sentFrom text, arc text, key text, receipt text,
				session text, answer text, error text, at text not null, ended text
			);
			create index if not exists runs_about on runs (about);
			create table if not exists replies (
				id text primary key, about text not null, answer text, text text, "by" text not null, who text not null,
				at text not null
			);
			create index if not exists replies_about on replies (about);
		`);
		// Nothing is at work before this process has started it.
		this.#db
			.prepare(
				`update runs set state = 'stopped', ended = ?, error = 'Arc was closed while it ran'
				where kind = 'once' and state in ('waiting', 'running')`,
			)
			.run(now());
	}

	run(id: string): Run | undefined {
		return this.#db.prepare("select * from runs where id = ?").get(id) as Run | undefined;
	}

	/** The conversations still open. */
	lasting(): Run[] {
		return this.#db.prepare("select * from runs where kind = 'lasting' order by at").all() as unknown as Run[];
	}

	send(sent: Sent): Run {
		const text = sent.text.trim();
		if (!text) throw new Error("there is nothing to send");
		if (sent.kind === "lasting" && !sent.session) throw new Error("a lasting run needs its conversation");
		const id = `run-${randomUUID()}`;
		const once = sent.kind === "once";
		const first = text.split("\n")[0]!;
		const title = sent.title?.trim() || (first.length > 80 ? `${first.slice(0, 79)}…` : first);
		const run: Run = {
			id,
			kind: sent.kind,
			state: once ? "waiting" : "idle",
			title,
			text,
			about: sent.about ?? null,
			by: sent.by,
			who: sent.who,
			sentFrom: sent.sentFrom ?? null,
			arc: once ? (sent.arc ?? DEFAULT.arc) : null,
			key: once ? (sent.key ?? DEFAULT.key) : null,
			// Known before it is made, so what the run asks can be watched while it works.
			receipt: once ? receiptId(id) : null,
			session: sent.session ?? null,
			answer: null,
			error: null,
			at: now(),
			ended: null,
		};
		const names = Object.keys(run);
		this.#db
			.prepare(
				`insert into runs (${names.map((n) => `"${n}"`).join(", ")}) values (${names.map(() => "?").join(", ")})`,
			)
			.run(...(Object.values(run) as (string | null)[]));
		if (once) {
			this.#queue.push({ id, args: { text, about: run.about, ...sent.args } });
			this.#next();
		}
		this.#tell(run);
		return this.run(id)!;
	}

	/** Where a lasting run stands, as its conversation says. */
	state(id: string, state: RunState): void {
		if (this.run(id)?.state !== state) this.#set(id, { state });
	}

	stop(id: string): Run {
		const run = this.run(id);
		if (!run) throw new Error(`there is no run ${id}`);
		const at = this.#queue.findIndex((one) => one.id === id);
		if (at >= 0) this.#queue.splice(at, 1);
		this.#going.get(id)?.abort();
		if (run.kind === "once" && !OVER.includes(run.state)) this.#set(id, { state: "stopped", ended: now() });
		return this.run(id)!;
	}

	reply(reply: Omit<Reply, "id" | "at">): Reply {
		if (!reply.answer && !reply.text?.trim()) throw new Error("there is nothing to save");
		const made = { ...reply, id: `reply-${randomUUID()}`, at: now() };
		this.#db
			.prepare(`insert into replies (id, about, answer, text, "by", who, at) values (?, ?, ?, ?, ?, ?, ?)`)
			.run(made.id, made.about, made.answer, made.text, made.by, made.who, made.at);
		this.#tell();
		return made;
	}

	/** Takes a reply back. Only who saved it can. */
	unreply(id: string, who: string): boolean {
		const gone = Number(this.#db.prepare("delete from replies where id = ? and who = ?").run(id, who).changes) > 0;
		if (gone) this.#tell();
		return gone;
	}

	close(): void {
		this.#queue.length = 0;
		for (const going of this.#going.values()) going.abort();
		this.#db.close();
	}

	#set(id: string, some: Partial<Run>): void {
		const names = Object.keys(some);
		this.#db
			.prepare(`update runs set ${names.map((n) => `"${n}" = ?`).join(", ")} where id = ?`)
			.run(...(Object.values(some) as (string | null)[]), id);
		this.#tell(this.run(id));
	}

	#next(): void {
		while (this.#going.size < AT_ONCE && this.#queue.length > 0) {
			const { id, args } = this.#queue.shift()!;
			const stop = new AbortController();
			this.#going.set(id, stop);
			void this.#work(id, args, stop.signal).finally(() => {
				this.#going.delete(id);
				if (this.#db.isOpen) this.#next();
			});
		}
	}

	async #work(id: string, args: Args, signal: AbortSignal): Promise<void> {
		this.#set(id, { state: "running" });
		let end: Partial<Run>;
		try {
			const { status, value, error } = await this.#asks(this.run(id)!, args, signal);
			const fine = status === "ok" || status === "empty";
			const answer = value === null ? null : typeof value === "string" ? value : JSON.stringify(value);
			end = fine ? { state: "done", answer } : { state: "failed", error: error ?? status };
		} catch (problem) {
			end = { state: "failed", error: problem instanceof Error ? problem.message : String(problem) };
		}
		// Stopped meanwhile: that has been said, and what came after is not an answer to anyone.
		if (signal.aborted || !this.#db.isOpen) return;
		this.#set(id, { ...end, ended: now() });
	}
}
