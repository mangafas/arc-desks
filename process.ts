// Arc runs in a process of its own: its code keys block while they run, and Pi's server must not. One process per
// server, started at the first ask and stopped with the plugin.
import { type ChildProcess, spawn } from "node:child_process";
import { createInterface } from "node:readline";
import {
	BACKGROUND_CONTEXT,
	type Context,
	type Ctx,
	event,
	type FacetHost,
	method,
	obj,
	type PiRoamPrincipal,
	type Static,
	unknown,
	until,
	untilAborted,
	Workspace,
	type WorkspaceId,
	withAbortSignal,
} from "@earendil-works/pi-roam/v1";
import { ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import type { SessionSummary } from "@earendil-works/pi-roam/v1/sessions";
import type { Run, RunState } from "./arc/work.ts";
import { followBacking } from "./backing.ts";
import { Changed } from "./contract.ts";
import { arcProgram, worldPlace } from "./place.ts";
import { arcPlugin } from "./plugin.ts";

export const Arc = arcPlugin.local("arc", {
	version: 1,
	params: {},
	members: {
		call: method(obj({ request: unknown() }), unknown()),
		changed: event(Changed),
	},
});

type Line = { readonly n?: number; readonly ok?: unknown; readonly error?: string; readonly changed?: Run | null };
type Waiting = { readonly resolve: (value: unknown) => void; readonly reject: (error: Error) => void };

class ArcProcess {
	#child: ChildProcess | undefined;
	#n = 0;
	readonly #waiting = new Map<number, Waiting>();
	readonly #world: string | undefined;
	readonly #changed: (run: Run | null) => void;

	constructor(world: string | undefined, changed: (run: Run | null) => void) {
		this.#world = world;
		this.#changed = changed;
	}

	call(request: object): Promise<unknown> {
		const child = this.#started();
		const n = ++this.#n;
		return new Promise((resolve, reject) => {
			this.#waiting.set(n, { resolve, reject });
			child.stdin?.write(`${JSON.stringify({ ...request, n })}\n`);
		});
	}

	stop(): void {
		this.#child?.stdin?.end();
		this.#ended(undefined, "stopped");
	}

	#started(): ChildProcess {
		if (this.#child) return this.#child;
		const { file, released } = arcProgram();
		const child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", file], {
			stdio: ["pipe", "pipe", "pipe"],
			env: {
				...process.env,
				...(this.#world && { ARC_WORLD: this.#world }),
				...(released && { ARC_RELEASED: "1" }),
			},
		});
		this.#child = child;
		let problem = "";
		child.stderr.on("data", (chunk) => {
			problem = (problem + String(chunk)).slice(-2_000);
		});
		child.stdin.on("error", () => {});
		child.on("error", (error) => this.#ended(child, error.message));
		child.on("exit", (code) => this.#ended(child, `exit ${code}: ${problem.trim()}`));
		createInterface({ input: child.stdout }).on("line", (line) => {
			const { n, ok, error, changed } = JSON.parse(line) as Line;
			if (n === undefined) return this.#changed(changed ?? null);
			const waiting = this.#waiting.get(n);
			this.#waiting.delete(n);
			if (error === undefined) waiting?.resolve(ok);
			else waiting?.reject(new Error(error));
		});
		return child;
	}

	/** Its calls fail; the next call starts another process. */
	#ended(child: ChildProcess | undefined, why: string): void {
		if (child !== undefined && child !== this.#child) return;
		this.#child = undefined;
		for (const { reject } of this.#waiting.values()) reject(new Error(`arc: ${why}`));
		this.#waiting.clear();
	}
}

/** Runs as the server itself. */
export type AsServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>, context?: Context) => Promise<T>;

/** Says whether a conversation's agent is at work, each time that changes, for the list of runs. */
async function follow(run: Run, as: AsServer, context: Context, say: (state: RunState) => Promise<unknown>) {
	const workspace = run.session!.slice("session.".length) as WorkspaceId;
	await as(async (ctx) => {
		const { activity } = await ctx.get(Workspace, { workspace });
		let was: string | undefined;
		await until(
			activity!,
			({ summary }) => {
				const now = (summary as SessionSummary | null)?.run ?? "idle";
				if (now !== was) say(now === "busy" ? "running" : now).catch(() => {});
				was = now;
				return false;
			},
			ctx,
		);
	}, context);
}

/** `ended` is told of each run an agent sent that is over, to tell that agent. */
export function serveArc(host: FacetHost<PiRoamPrincipal>, ended: (run: Run, as: AsServer) => Promise<void>): void {
	host.serve(Arc, (_params, self) => {
		const runtime = self.registry(ServerRuntime);
		const as: AsServer = (fn, context = BACKGROUND_CONTEXT) => runtime.value.host.root(fn, context);
		const changed = self.events<Static<typeof Changed>>();
		const over = new AbortController();
		const followed = new Set<string>();
		const keepUp = (run: Run) => {
			if (run.kind !== "lasting" || followed.has(run.id)) return;
			followed.add(run.id);
			follow(run, as, withAbortSignal(over.signal, BACKGROUND_CONTEXT), (state) =>
				arc.call({ do: "state", run: run.id, state }),
			).catch(() => {}); // gone, or the server is
		};
		const world = worldPlace(runtime.value.dataDir);
		const arc: ArcProcess = new ArcProcess(world, (run) => {
			changed.emit({ run: run?.id ?? null });
			if (run) keepUp(run);
			// A conversation that is gone has nobody to tell.
			if (run?.sentFrom && run.ended) ended(run, as).catch(() => {});
		});
		self.onLive(async (ctx) => {
			const stopFollowing = followBacking(world, () => changed.emit({ run: null }));
			try {
				await untilAborted(ctx);
			} finally {
				stopFollowing();
				over.abort();
				arc.stop();
			}
		});
		// The conversations of before are kept up with from the first ask on.
		let started = false;
		return {
			changed,
			call: ({ request }) => {
				if (!started)
					arc.call({ do: "lasting" }).then(
						(runs) => (runs as Run[]).forEach(keepUp),
						() => {},
					);
				started = true;
				return arc.call(request as object);
			},
		};
	});
}
