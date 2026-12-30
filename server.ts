// The board on the server: its pins, and `ask` passed to Arc with who is asking. The caller never says who they are;
// the principal does.
import {
	arr,
	BACKGROUND_CONTEXT,
	type Ctx,
	contribute,
	defineFacet,
	forbidden,
	invalid,
	type PersonId,
	PI_WORKSPACE,
	type PiRoamPrincipal,
	type SessionId,
	sessionOf,
	str,
	Workspace,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { callerKey, Http, makeWorkspace, ServerRuntime, Things, thingServer } from "@earendil-works/pi-roam/v1/server";
import { SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import type { Say } from "./arc/scripts.ts";
import type { Reply, Run, Sent } from "./arc/work.ts";
import { DECIDE } from "./components/scripts/decide.ts";
import { BoardKind, type Room, type Shown, WorldAppId } from "./contract.ts";
import { INTRO_ROUTE, introPage } from "./intro.ts";
import { messages } from "./messages.ts";
import { worldPlace } from "./place.ts";
import { arcPlugin } from "./plugin.ts";
import { Arc, type AsServer, serveArc } from "./process.ts";

const Pins = arcPlugin.thingValue(BoardKind, "pins", { version: 1, schema: arr(str()), empty: [] });

export default defineFacet((host) => {
	serveArc(host, tellSender);
	// A Roam that is there for one world opens on it, so that the sign-in link lands on the desk. Roam keeps the first
	// offer made, so such a world's `pi.json` leaves Roam's own home out.
	if (process.env.ARC_WORLD)
		contribute(host, arcPlugin.id("start"), (self) => {
			self.onLive(async (ctx) => {
				await (await ctx.get(Things, {})).offerDefaultApp({ app: WorldAppId }, ctx);
			});
		});
	// The film in front of a desk is a page of its own: Roam's lets no script in that isn't Roam's.
	contribute(host, arcPlugin.id("intro"), (self) => {
		const runtime = self.registry(ServerRuntime);
		self.contribute(Http, {
			csp: { "frame-src": ["'self'"] },
			// Without signing in, as a frame can't. It is that one file, and has nothing of the desk's in it.
			routes: {
				[`GET ${INTRO_ROUTE}`]: {
					public: true,
					handler: async ({ framer }) => introPage(framer, worldPlace(runtime.value.dataDir)),
				},
			},
		});
	});
	thingServer(host, BoardKind, {
		values: [Pins],
		implement: ({ thing, workspace, granted, self }) => {
			const runtime = self.registry(ServerRuntime);
			const as: AsServer = (fn) => runtime.value.host.root(fn, BACKGROUND_CONTEXT);
			const pins = Pins.at(self, thing);
			const arc = self.get(Arc, {});
			const call = async <T = Shown>(request: object, ctx: Ctx<PiRoamPrincipal>): Promise<T> => {
				try {
					return (await arc.call({ request }, ctx)) as T;
				} catch (error) {
					throw invalid("args", error instanceof Error ? error.message : String(error));
				}
			};
			const caller = (ctx: Ctx<PiRoamPrincipal>) => {
				const p = ctx.principal;
				if (p?.kind === "worker") return { who: `agent.${p.session}`, session: `session.${p.session}` };
				return { who: p?.kind === "person" ? `person.${p.person}` : "server", session: `session.${workspace}` };
			};
			/** Who acts, by the name people know. */
			const named = (ctx: Ctx<PiRoamPrincipal>) => {
				const p = ctx.principal;
				return { who: caller(ctx).who, by: p?.kind === "person" ? p.name : "Agent" };
			};
			// Always ask Roam as the current principal. Neither a saved URL nor a board grant confers desk access.
			const access = (room: WorkspaceId, ctx: Ctx<PiRoamPrincipal>) =>
				as(async (root) =>
					(await root.get(Things, {})).answerOf(
						{ workspace: room, thing: room, callerKey: callerKey(ctx.principal!) },
						root,
					),
				);
			const scope = async (requested: WorkspaceId | undefined, ctx: Ctx<PiRoamPrincipal>) => {
				const p = ctx.principal;
				if (p?.kind === "worker") {
					const own = p.session as WorkspaceId;
					if (requested && requested !== own) throw forbidden("Use this desk’s own agent");
					if (!requested && (await call<Room | null>({ do: "room", room: own }, ctx))) return own;
				}
				return requested;
			};
			/** Whether a person runs this place: what they approve runs with this computer's permissions. */
			const runs = async (ctx: Ctx<PiRoamPrincipal>) => {
				if (ctx.principal?.kind !== "person") return false;
				const at =
					workspace === PI_WORKSPACE
						? await as(async (root) => (await root.get(Things, {})).pi({}, root))
						: workspace;
				return (await access(at, ctx))?.ticks.includes("share") === true;
			};
			/** What a person says of a script. Then `kit scripts` answers as it stands, and the agent that wrote it is told. */
			const decided = async (args: Readonly<Record<string, unknown>>, ctx: Ctx<PiRoamPrincipal>) => {
				if (!(await runs(ctx))) throw forbidden("Only a person who is an admin here can decide on a script.");
				const { name, revision, say, source } = args;
				const decision = { name, revision, say, source, ...named(ctx) };
				const draft = await call<{ who: string; args: string }>({ do: "decide", decision }, ctx);
				if (draft.who.startsWith("agent.")) {
					const what = { approve: "approved", decline: "declined", off: "turned off" }[say as Say];
					const how = `Ask the arc scripts for ${name}, with args such as ${draft.args}, and check the answer.`;
					tellSession(as, draft.who.slice("agent.".length) as SessionId, {
						text: `${decision.by} ${what} version ${revision} of your script ${name}.${say === "approve" ? ` ${how}` : ""}`,
						id: `script.${name}.${revision}.${say}.${Date.now()}`,
					}).catch(() => {}); // a conversation that is gone has nobody to tell
				}
				return call({ do: "ask", arc: "kit", key: "scripts", args: { name }, ...caller(ctx) }, ctx);
			};
			const authorize = async (room: WorkspaceId, ctx: Ctx<PiRoamPrincipal>) => {
				const right = await access(room, ctx);
				if (!right) throw forbidden("This desk is unavailable");
				return right.ticks;
			};
			return {
				pins: () => pins.value,
				changed: () => arc.changed,
				send: async ({ kind, args, model, ...sent }, ctx) => {
					const p = ctx.principal;
					if (p?.kind === "worker" && (await scope(undefined, ctx)))
						throw forbidden("Keep private work in the desk conversation.");
					const from = p?.kind === "worker" ? { sentFrom: `session.${p.session}` } : {};
					const what = { ...sent, kind, ...named(ctx), ...from, ...(args && { args: args as Sent["args"] }) };
					let session: SessionId | undefined;
					if (kind === "lasting") {
						if (p?.kind !== "person") throw forbidden("arc: only a person starts a conversation");
						session = await converse(as, workspace, { ...sent, model, person: p.person, name: p.name });
					}
					const run = await call<Run>(
						{ do: "send", sent: { ...what, ...(session && { session: `session.${session}` }) } },
						ctx,
					);
					return { id: run.id, session: run.session };
				},
				stop: async ({ run }, ctx) => {
					const { state, session } = await call<Run>({ do: "stop", run }, ctx);
					if (session)
						await as(async (root) =>
							(await root.get(SessionControl, { session: session.slice("session.".length) as SessionId })).stop(
								{},
								root,
							),
						);
					return state;
				},
				reply: async ({ about, answer, text }, ctx) => {
					const reply = { about, answer: answer ?? null, text: text ?? null, ...named(ctx) };
					return (await call<Reply>({ do: "reply", reply }, ctx)).id;
				},
				unreply: ({ reply }, ctx) => call<boolean>({ do: "unreply", run: reply, who: caller(ctx).who }, ctx),
				rooms: async ({ room }, ctx) => {
					if (room) {
						if (!(await access(room, ctx))) return [];
						const row = await call<Room | null>({ do: "room", room }, ctx);
						return row ? [row] : [];
					}
					const list = await call<Room[]>({ do: "rooms" }, ctx);
					const visible: Room[] = [];
					for (const row of list) if (await access(row.room, ctx)) visible.push(row);
					return visible;
				},
				ask: async (
					{ arc: subject, key, args, source, call: id, room: requested, private: creating, model },
					ctx,
				) => {
					// No key, though it is asked like one: neither a page nor another key can ask it (components/scripts/decide.ts).
					if (subject === DECIDE.arc && key === DECIDE.key && id === DECIDE.call) return decided(args ?? {}, ctx);
					const p = ctx.principal;
					let room = await scope(requested, ctx);
					if (creating) {
						if (
							room !== undefined ||
							p?.kind !== "person" ||
							subject !== "kit" ||
							key !== "saveDesk" ||
							args?.base !== 0 ||
							typeof args.name !== "string" ||
							!args.name.trim() ||
							source !== undefined
						)
							throw invalid("args", "Create a new private desk with a name");
						const name = args.name.trim();
						room = await as(async (root) => {
							const things = await root.get(Things, {});
							const at = workspace === PI_WORKSPACE ? await things.pi({}, root) : workspace;
							const right = await things.answerOf({ workspace: at, thing: at, callerKey: callerKey(p) }, root);
							if (!right?.makes?.includes(SessionWorkspace.name))
								throw forbidden("Creating a private desk needs permission to make a session");
							return (
								await makeWorkspace(
									things,
									SessionWorkspace,
									{
										workspace: at,
										name,
										input: { shared: false, ...(model && { model }) },
										by: { kind: "person", person: p.person },
									},
									root,
								)
							).workspace;
						});
					}
					if (room !== undefined) {
						const ticks = await authorize(room, ctx);
						if (key === "publishDesk" && (p?.kind !== "person" || !ticks.includes("share")))
							throw forbidden("Only a desk admin can publish to the world library.");
						if (key === "saveDesk" && (p?.kind === "worker" || !ticks.includes("rename")))
							throw forbidden(
								"An editor must save the desk. Preview changes with kit desks {draft} and present the receipt for review.",
							);
						if (
							(key === "present" || key === "saveSetup" || key === "proposeScript") &&
							!ticks.includes("request") &&
							!ticks.includes("rename")
						)
							throw forbidden("Presenting, saving and putting scripts forward need Participant access.");
					} else if (key === "publishDesk" && (p?.kind !== "person" || !granted.has("write")))
						throw forbidden("Publishing to the world library needs a person with Pin permission.");
					else if (key === "saveSetup" && subject === "kit" && !granted.has("write") && !granted.has("send"))
						throw forbidden("Saving a setup needs the board’s Pin or Send permission.");
					else if ((key === "saveDesk" || key === "present") && !granted.has("write"))
						throw forbidden("Changing desks needs the board’s Pin permission.");
					else if (key === "proposeScript" && !granted.has("write"))
						throw forbidden("Putting a script forward needs the board’s Pin permission.");
					if (source !== undefined && !granted.has("write"))
						throw forbidden("arc: your own source needs Pin", { message: messages.message("ownSource") });
					const by = caller(ctx);
					const askId = id === undefined ? undefined : `${by.who}:${id}`;
					const result = await call(
						{
							do: "ask",
							arc: subject,
							key,
							args,
							source,
							askId,
							...by,
							by: named(ctx).by,
							room,
							creating,
							...(room && { session: `session.${room}` }),
						},
						ctx,
					);
					// Only a rejected first revision leaves a newly created, empty session.
					if (creating && room && result.status !== "ok") {
						const unused = room;
						await as(async (root) =>
							(await root.get(Workspace, { workspace })).removeWorkspace!({ workspace: unused }, root),
						);
					}
					return result;
				},
				show: async ({ receipt, room: requested }, ctx) => {
					const room = await scope(requested, ctx);
					if (room !== undefined) await authorize(room, ctx);
					return call({ do: "show", receipt, room }, ctx);
				},
				pin: async ({ receipt }, ctx) => {
					await call({ do: "show", receipt }, ctx); // only a receipt that exists
					let n = 0;
					await pins.update((now) => {
						const next = now.includes(receipt) ? now : [...now, receipt];
						n = next.length;
						return next;
					}, ctx);
					return n;
				},
				unpin: async ({ receipt }, ctx) => {
					let n = 0;
					await pins.update((now) => {
						const next = now.filter((id) => id !== receipt);
						n = next.length;
						return next;
					}, ctx);
					return n;
				},
				again: async ({ receipt }, ctx) => {
					const shown = await call({ do: "again", receipt, ...caller(ctx) }, ctx);
					await pins.update((now) => now.map((id) => (id === receipt ? shown.receipt : id)), ctx);
					return shown;
				},
			};
		},
	});
});

type Asked = {
	readonly text: string;
	readonly title?: string;
	readonly model?: ModelChoice;
	readonly person: PersonId;
	readonly name: string;
};
/** A lasting conversation beside the board, for whoever has the board. Its agent sees the board from there, so it can ask Arc. */
async function converse(
	as: AsServer,
	workspace: WorkspaceId,
	{ text, title, model, person, name }: Asked,
): Promise<SessionId> {
	return as(async (ctx) => {
		const things = await ctx.get(Things, {});
		const by = { kind: "person", person } as const;
		const called = (title?.trim() || text.trim().split("\n")[0]!).slice(0, 80);
		// The app's board is asked for under a name of Pi's own workspace, which nothing can be made in.
		const at = workspace === PI_WORKSPACE ? await things.pi({}, ctx) : workspace;
		const made = await makeWorkspace(
			things,
			SessionWorkspace,
			{ workspace: at, name: called, input: { shared: true, ...(model && { model }) }, by },
			ctx,
		);
		const session = sessionOf(made.workspace);
		const control = await ctx.get(SessionControl, { session });
		await control.send({ text, author: { kind: "person", person, name }, requestId: "first" }, ctx);
		return session;
	});
}

/** Tells the agent that sent a run how it ended, so that it can go on meanwhile and need not wait. */
async function tellSender(run: Run, as: AsServer): Promise<void> {
	const session = run.sentFrom!.slice("session.".length) as SessionId;
	const text = [`The run "${run.title}" (${run.id}) is ${run.state}.`, run.answer ?? run.error]
		.filter(Boolean)
		.join("\n\n");
	await tellSession(as, session, { text, id: run.id });
}

/** Says something to a conversation's agent, once by its `id`. */
async function tellSession(
	as: AsServer,
	session: SessionId,
	{ text, id }: { readonly text: string; readonly id: string },
): Promise<void> {
	await as(async (ctx) =>
		(await ctx.get(SessionControl, { session })).send(
			{
				text,
				author: { kind: "plugin", plugin: arcPlugin.name, name: "Arc" },
				requestId: id,
				whenBusy: "followUp",
			},
			ctx,
		),
	);
}
