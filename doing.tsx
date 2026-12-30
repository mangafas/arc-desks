// What a reader does from a page, not only reads: sends work off to Arc, talks in a conversation, saves a reply, runs a
// query of their own. Each goes through the board, so a reader who may not do it is told, and Arc knows who did.
import { Button } from "@earendil-works/elanor-react";
import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { ConfirmPopover, ErrorLine, useMe } from "@earendil-works/pi-roam/v1/web";
import { SessionFrame } from "@earendil-works/pi-roam/v1/web/coding";
import { firstOffered, ModelPicker, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import type { Reply, Run } from "./arc/work.ts";
import type { Options } from "./components/index.ts";
import type { SendInput, Shown } from "./contract.ts";
import css from "./doing.module.css";
import { type Row, shapeOf } from "./shape.ts";
import { type Hold, STILL } from "./steer.tsx";
import { Choice } from "./ui/controls.tsx";
import { Grid } from "./ui/grid.tsx";
import { State } from "./ui/state.tsx";
import { Text } from "./ui/text.tsx";
import type { Row as KitRow } from "./ui/types.ts";
import { Queue, type QueueProps } from "./ui/work.tsx";

/** What the reader may do on this board. */
export type Doing = {
	/** Where a conversation started here is made. */
	readonly place: WorkspaceId | undefined;
	readonly send: (input: SendInput) => Promise<{ readonly id: string; readonly session: string | null }>;
	readonly stop: (run: string) => Promise<unknown>;
	readonly reply: (input: { about: string; answer?: string; text?: string }) => Promise<string>;
	readonly unreply: (reply: string) => Promise<unknown>;
};
/** Asks with a query of the reader's own. */
export type Ask = (arc: string, key: string, args?: Record<string, unknown>, source?: string) => Promise<Shown>;

const NOT_YOURS = "Your role here can read, not send.";
const problemOf = (problem: unknown) => (problem instanceof Error ? problem.message : String(problem));

/** One thing at a time, and why the last one didn't work. */
function useDoing() {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();
	const run = async (what: () => Promise<unknown>) => {
		setBusy(true);
		setError(undefined);
		try {
			await what();
		} catch (problem) {
			setError(problemOf(problem));
		} finally {
			setBusy(false);
		}
	};
	return { busy, error, run };
}

const when = (at: string) =>
	new Date(at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function Box(props: {
	readonly label: string;
	readonly hint: string | undefined;
	readonly value: string;
	readonly onChange: (text: string) => void;
	readonly onSend: () => void;
	readonly code?: boolean;
}) {
	return (
		<textarea
			className={props.code ? css.code : css.box}
			aria-label={props.label}
			placeholder={props.hint}
			rows={props.code ? 5 : 4}
			spellCheck={!props.code}
			value={props.value}
			onChange={(event) => props.onChange(event.currentTarget.value)}
			onKeyDown={(event) => {
				if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
				event.preventDefault();
				props.onSend();
			}}
		/>
	);
}

const KINDS = { once: "One-off", lasting: "Conversation" } as const;
type Draft = { readonly title?: string; readonly text?: string; readonly kind?: "once" | "lasting" } | null;

export function SendTile(
	props: Options["send"] & {
		readonly label: string;
		/** The agent key a one-off run asks. */
		readonly asks: string | undefined;
		readonly draft: Draft;
		readonly about: string | null;
		readonly sets: Readonly<Record<string, string>>;
		readonly hold: Hold;
		readonly doing: Doing | undefined;
	},
) {
	const { label, draft, about, sets, hold, doing, kinds = ["once", "lasting"], arc, asks, hint } = props;
	const [text, setText] = useState(draft?.text ?? "");
	const [picked, setKind] = useState(draft?.kind);
	const kind = picked && kinds.includes(picked) ? picked : kinds[0]!;
	const [model, setModel] = useState<ModelChoice>();
	const [starts, setStarts] = useState<ModelChoice | null>(null);
	const { busy, error, run } = useDoing();
	const place = kind === "lasting" ? doing?.place : undefined;
	const ready = doing && !busy && text.trim() !== "" && (kind === "once" || starts !== null);
	const send = () =>
		ready &&
		run(async () => {
			// The title is the request's own only while the box still holds that request.
			const title = draft?.title && text === draft.text ? { title: draft.title } : {};
			const target = kind === "once" && arc && asks ? { arc, key: asks } : {};
			const sent: Readonly<Record<string, string | null>> = await doing.send({
				kind,
				text,
				about,
				...title,
				...target,
				...(kind === "lasting" && starts && { model: starts }),
			});
			setText("");
			const called = title.title ?? text.trim().split("\n")[0]!.slice(0, 80);
			hold(
				Object.fromEntries(Object.entries(sets).map(([name, column]) => [name, sent[column] ?? null])),
				Object.fromEntries(Object.keys(sets).map((name) => [name, called])),
			);
		});
	return (
		<div className={css.write} data-kit="send">
			<Box label={label} hint={hint} value={text} onChange={setText} onSend={send} />
			<div className={css.row}>
				{kinds.length > 1 && (
					<Choice
						label="Kind"
						options={kinds.map((id) => ({ id, label: KINDS[id] }))}
						value={kind}
						onChange={(id) => setKind(id as typeof kind)}
					/>
				)}
				{place !== undefined && <ChatModel place={place} picked={model} onPick={setModel} told={setStarts} />}
				<Button hierarchy="primary" density="compact" disabled={!ready} onClick={send}>
					Send
				</Button>
			</div>
			<ErrorLine text={doing ? error : NOT_YOURS} />
		</div>
	);
}

/** Leaving a box may move what stands below it: the press still counts where it began. */
const stay = (event: PointerEvent<HTMLElement>) => event.currentTarget.setPointerCapture(event.pointerId);

/** A button that asks a key, and says what came of it. A risky one makes sure first. */
export function PressTile(
	props: Options["press"] & {
		readonly ask: () => Promise<Shown>;
		/** What is asked now, so that what was said about another is not left standing. */
		readonly question: string;
		readonly sets: Readonly<Record<string, string>>;
		readonly hold: Hold;
		readonly leave: (() => void) | undefined;
		readonly doing: Doing | undefined;
	},
) {
	const {
		label,
		after,
		risky,
		warns = "This can’t be taken back here.",
		ask,
		question,
		sets,
		hold,
		leave,
		doing,
	} = props;
	const [said, setSaid] = useState<{ readonly to: string; readonly text: string }>();
	const { busy, error, run } = useDoing();
	const latest = useRef({ ask, question });
	latest.current = { ask, question };
	const press = () =>
		run(async () => {
			setSaid(undefined);
			// What was typed or slid just before counts once it has been still, and this press means it with the rest.
			await new Promise((next) => setTimeout(next, STILL + 50));
			const { status, error: refused, value } = await latest.current.ask();
			if (status !== "ok") throw new Error(refused ?? status);
			const answer = (value ?? {}) as Readonly<Record<string, unknown>>;
			setSaid({ to: latest.current.question, text: String(answer.said ?? "Done.") });
			const set = Object.entries(sets).map(([name, column]) => [name, answer[column] ?? null]);
			// Called nothing: a list that asks again because of it is not narrowed by it.
			if (set.length > 0) hold(Object.fromEntries(set), Object.fromEntries(set.map(([name]) => [name, ""])));
		});
	return (
		<div className={css.write} data-kit="press">
			<div className={css.press}>
				{risky ? (
					<ConfirmPopover
						trigger={
							<Button hierarchy="secondary" density="compact" disabled={!doing || busy} onPointerDown={stay}>
								{label}
							</Button>
						}
						title={`${label}?`}
						text={warns}
						act={label}
						onConfirm={press}
					/>
				) : (
					<Button
						hierarchy="primary"
						density="compact"
						disabled={!doing || busy}
						onPointerDown={stay}
						onClick={press}
					>
						{label}
					</Button>
				)}
				{said?.to === question && <output>{said.text}</output>}
				{said?.to === question && leave && after && (
					<Button hierarchy="tertiary" density="compact" onClick={leave}>
						{after}
					</Button>
				)}
			</div>
			<ErrorLine text={doing ? error : NOT_YOURS} />
		</div>
	);
}

export function ReplyTile(
	props: Options["reply"] & {
		readonly label: string;
		readonly replies: readonly Reply[];
		readonly about: string | null;
		readonly empty: string | undefined;
		readonly doing: Doing | undefined;
	},
) {
	const { label, replies, about, hint, empty, doing } = props;
	const me = useMe();
	const [text, setText] = useState("");
	const { busy, error, run } = useDoing();
	if (about === null) return <State empty={empty ?? "Nothing chosen."} />;
	const save = () =>
		doing &&
		!busy &&
		text.trim() &&
		run(async () => {
			await doing.reply({ about, text });
			setText("");
		});
	return (
		<div className={css.write} data-kit="reply">
			{replies
				.filter((reply) => reply.about === about)
				.toReversed()
				.map((reply) => (
					<Said key={reply.id} by={reply.by} at={reply.at}>
						{reply.answer && <span className={css.tag}>{reply.answer}</span>}
						{reply.text && <Text text={reply.text} />}
						{doing && me?.kind === "person" && reply.who === `person.${me.person}` && (
							<Button hierarchy="tertiary" density="compact" onClick={() => run(() => doing.unreply(reply.id))}>
								Take back
							</Button>
						)}
					</Said>
				))}
			<Box label={label} hint={hint} value={text} onChange={setText} onSend={save} />
			<div className={css.row}>
				<Button hierarchy="primary" density="compact" disabled={!doing || busy || !text.trim()} onClick={save}>
					Save reply
				</Button>
			</div>
			<ErrorLine text={doing ? error : NOT_YOURS} />
		</div>
	);
}

function Said({ by, at, children }: { by: string; at: string; children: ReactNode }) {
	return (
		<article className={css.said}>
			<header>
				<b>{by}</b> <time dateTime={at}>{when(at)}</time>
			</header>
			{children}
		</article>
	);
}

const STATES: Readonly<Record<string, string>> = {
	waiting: "Waiting for its turn",
	running: "Working",
	done: "Done",
	failed: "Failed",
	stopped: "Stopped",
};

/** One run: a question with its answer, or a conversation to take part in. */
export function ChatTile({ run, doing }: { readonly run: Run | undefined; readonly doing: Doing | undefined }) {
	const { busy, error, run: act } = useDoing();
	if (!run) return <State empty="No runs yet." />;
	if (run.kind === "lasting" && run.session)
		return <Conversation key={run.session} session={run.session.slice("session.".length) as SessionId} />;
	const going = run.state === "waiting" || run.state === "running";
	return (
		<div className={css.once} data-kit="chat" data-state={run.state}>
			<Said by={run.by} at={run.at}>
				<Text text={run.text} />
			</Said>
			{run.answer !== null && (
				<Said by="Arc" at={run.ended ?? run.at}>
					<Text text={run.answer} />
				</Said>
			)}
			{run.state !== "done" && (
				<div className={css.row}>
					<output data-bad={run.state === "failed" || undefined}>
						{STATES[run.state] ?? run.state}
						{run.error && `: ${run.error}`}
					</output>
					{going && doing && (
						<Button
							hierarchy="secondary"
							density="compact"
							disabled={busy}
							onClick={() => act(() => doing.stop(run.id))}
						>
							Stop
						</Button>
					)}
				</div>
			)}
			<ErrorLine text={error} />
		</div>
	);
}

/** Roam's own session screen, whole: people, sharing, subagents, files and what the agent made are its to show. */
export function Conversation({ session }: { readonly session: SessionId }) {
	return (
		<div className={css.talk} data-kit="chat" data-session={session}>
			<SessionFrame session={session} />
		</div>
	);
}

/** The model a new conversation starts with, as Roam's own start screen picks it. With none, its list signs in to one. */
export function ChatModel(props: {
	readonly place: WorkspaceId;
	readonly picked: ModelChoice | undefined;
	readonly onPick: (model: ModelChoice) => void;
	/** The one it would start with now. */
	readonly told: (model: ModelChoice | null) => void;
}) {
	const { place, picked, onPick, told } = props;
	const offered = useSessionModels(place, "new");
	const models = offered.kind === "ready" ? offered.rows : undefined;
	const nearest = useNearestDefaults(place);
	const own = nearest.kind === "ready" ? nearest.defaults?.model : undefined;
	const model = picked ?? own ?? firstOffered(models);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a choice is a new object each time, so by what it says
	useEffect(() => told(model), [JSON.stringify(model)]);
	return <ModelPicker addProvidersAt={place} models={models} onChange={onPick} value={model} variant="ghost" />;
}

/** A queue whose answers are saved. What has an answer by anyone is left out when the page opens. */
export function KeptQueue({
	doing,
	ask,
	...queue
}: QueueProps & { readonly doing: Doing | undefined; readonly ask: Ask }) {
	const [had, setHad] = useState<ReadonlySet<string>>();
	const [error, setError] = useState<string>();
	const saved = useRef(new Map<string, Promise<string>>());
	// biome-ignore lint/correctness/useExhaustiveDependencies: once, as the reader's own answers are known here already
	useEffect(() => {
		ask("work", "workReplies").then(
			({ value }) =>
				setHad(new Set((value as unknown as readonly Reply[]).filter((r) => r.answer).map((r) => r.about))),
			(problem) => setError(problemOf(problem)),
		);
	}, []);
	if (!had) return <State loading={!error} error={error} />;
	return (
		<>
			<ErrorLine text={doing ? error : NOT_YOURS} />
			<Queue
				{...queue}
				items={queue.items.filter((item) => !had.has(item.id))}
				onAnswer={(id, answer) => {
					// Who may not save one is told so already.
					if (!doing) return Promise.reject(new Error(NOT_YOURS));
					setError(undefined);
					const reply = doing.reply({ about: id, answer });
					saved.current.set(id, reply);
					queue.onAnswer?.(id, answer);
					return reply.catch((problem) => {
						saved.current.delete(id);
						setError(`Not saved: ${problemOf(problem)}`);
						throw problem;
					});
				}}
				onBack={(id) => {
					const reply = saved.current.get(id);
					if (reply && doing) reply.then(doing.unreply).catch((problem) => setError(problemOf(problem)));
				}}
			/>
		</>
	);
}

type Queried = { readonly rows: readonly Row[] };
/** A table and the query behind it, to change and run. It opens on the key's own answer. */
export function QueryTile(
	props: Options["query"] & {
		readonly label: string;
		readonly rows: readonly Row[];
		readonly asked: { readonly arc: string; readonly key: string; readonly args: Record<string, unknown> };
		readonly ask: Ask;
	},
) {
	const { label, rows, asked, ask, queries = [] } = props;
	const [source, setSource] = useState("");
	const [got, setGot] = useState<Queried>({ rows });
	const { busy, error, run } = useDoing();
	const own = useRef("");
	const { key } = asked;
	// biome-ignore lint/correctness/useExhaustiveDependencies: the query of another key is another query
	useEffect(() => {
		ask(key, "source").then(
			({ value }) => {
				own.current = String(value ?? "").trim();
				setSource(own.current);
			},
			() => {}, // its table is still there, and a query can be written from nothing
		);
	}, [key]);
	const go = (said = source) =>
		run(async () => {
			const shown = await ask(asked.arc, key, asked.args, said);
			if (shown.status !== "ok" && shown.status !== "empty") throw new Error(shown.error ?? shown.status);
			setGot({ rows: (shown.value ?? []) as readonly Row[] });
		});
	const { columns } = shapeOf(got.rows, {});
	const whole = (id: string) => got.rows.every((row) => row[id] === null || Number.isInteger(row[id]));
	const number = (id: string) => got.rows.every((row) => row[id] === null || typeof row[id] === "number");
	return (
		<div className={css.query} data-kit="query">
			<Box label={`${label}, query`} hint={undefined} value={source} onChange={setSource} onSend={() => go()} code />
			<div className={css.row}>
				{queries.map((query) => (
					<Button
						key={query.label}
						hierarchy="tertiary"
						density="compact"
						onClick={() => {
							setSource(query.source);
							go(query.source);
						}}
					>
						{query.label}
					</Button>
				))}
				<Button hierarchy="primary" density="compact" disabled={busy || !source.trim()} onClick={() => go()}>
					Run
				</Button>
			</div>
			<ErrorLine text={error} />
			<Grid
				// Other columns are another table: what was sorted or hidden in the last one means nothing here.
				key={columns.join(" ")}
				label={label}
				rows={got.rows.map((row, i) => ({ ...row, id: row.id ?? String(i) })) as unknown as readonly KitRow[]}
				columns={columns.map((id) => ({
					id,
					label: id,
					...(number(id) && { kind: "number" as const, digits: whole(id) ? 0 : 2 }),
				}))}
				toolbar
			/>
		</div>
	);
}
