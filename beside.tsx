// The agent beside what is open: its conversations, or the box that starts one.
import { type SessionId, sessionOf } from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { useEffect, useRef, useState } from "react";
import type { Run } from "./arc/work.ts";
import css from "./beside.module.css";
import { type Ask, ChatModel, Conversation, type Doing, SendTile } from "./doing.tsx";
import type { Subject } from "./shell.ts";
import { Icon } from "./ui/icon.tsx";

type Props = {
	readonly subject: Subject;
	readonly ask: Ask;
	readonly doing: Doing | undefined;
	/** Goes up when a run changes. */
	readonly beat: number;
	/** Asked already, in the search. It is sent at once, as a new conversation. */
	readonly question?: string | undefined;
	readonly taken?: () => void;
};
export function Beside(props: Props) {
	const { room } = props.subject;
	if (room)
		return (
			<div className={css.agent} data-arc-agent>
				<Conversation session={sessionOf(room)} />
			</div>
		);
	return <Conversations key={props.subject.about} {...props} />;
}

/** The board holds these conversations, so everyone who has the board can read and join. */
function Conversations({ subject, ask, doing, beat, question, taken }: Props) {
	const { about, name, looking, context } = subject;
	const [runs, list] = useState<readonly Run[]>([]);
	/** The open conversation's session. Empty for a new one, none until the first answer. */
	const [open, pick] = useState<string>();
	const [error, fail] = useState("");
	const [model, start] = useState<ModelChoice | null>(null);
	const [picked, choose] = useState<ModelChoice>();
	// biome-ignore lint/correctness/useExhaustiveDependencies: `ask` is a new function per render; a beat says a run changed
	useEffect(() => {
		let live = true;
		ask("work", "workRuns", { about, kind: "lasting" }).then(
			({ status, value, error }) => {
				if (!live) return;
				if (status !== "ok" && status !== "empty") return fail(error ?? status);
				const rows = (value ?? []) as unknown as readonly Run[];
				list(rows);
				pick((now) => now ?? rows[0]?.session ?? "");
			},
			(e) => live && fail(String(e)),
		);
		return () => {
			live = false;
		};
	}, [about, beat]);
	const sending = doing && {
		...doing,
		send: (input: Parameters<Doing["send"]>[0]) =>
			doing.send({
				...input,
				title: input.text.trim().split("\n")[0]!.slice(0, 80),
				text: `${input.text.trim()}\n\n${context}`,
			}),
	};
	// One question starts one conversation, however often this is drawn while it is under way.
	const sent = useRef<string>(undefined);
	// biome-ignore lint/correctness/useExhaustiveDependencies: goes when the question or the model it starts with is there
	useEffect(() => {
		if (!question) sent.current = undefined;
		if (!question || !sending || !model || sent.current === question) return;
		sent.current = question;
		sending.send({ kind: "lasting", text: question, about, model }).then(
			(run) => {
				pick(run.session ?? "");
				taken?.();
			},
			(problem: unknown) => {
				fail(problem instanceof Error ? problem.message : String(problem));
				taken?.();
			},
		);
	}, [question, model, sending !== undefined]);
	const waiting = question !== undefined && doing !== undefined;
	return (
		<div className={css.agent} data-arc-agent>
			{runs.length > 0 && !waiting && (
				<header>
					{(runs.length > 1 || !open) && (
						<select aria-label="Conversation" value={open} onChange={(e) => pick(e.target.value)}>
							{(!open || !runs.some((r) => r.session === open)) && (
								<option value={open}>New conversation</option>
							)}
							{runs.map((r) => (
								<option key={r.id} value={r.session ?? ""}>
									{r.title} · {r.by}
								</option>
							))}
						</select>
					)}
					{open && (
						<button type="button" onClick={() => pick("")}>
							<Icon name="plus" />
							New
						</button>
					)}
				</header>
			)}
			{error && <p role="alert">{error}</p>}
			{waiting ? (
				<div className={css.start}>
					<p className={css.asked}>{question}</p>
					{doing.place && <ChatModel place={doing.place} picked={picked} onPick={choose} told={start} />}
				</div>
			) : open ? (
				<Conversation key={open} session={open.slice("session.".length) as SessionId} />
			) : (
				open === "" && (
					<div className={css.start}>
						<h2>{name}</h2>
						{looking.length > 0 && (
							<ul aria-label="The agent is told what is open">
								{looking.map((one) => (
									<li key={one}>{one}</li>
								))}
							</ul>
						)}
						<p>Everyone on this board can read along and join in.</p>
						<SendTile
							label="New conversation"
							kinds={["lasting"]}
							asks={undefined}
							draft={null}
							about={about}
							sets={{ session: "session" }}
							hold={(held) => pick(String(held.session ?? ""))}
							doing={sending}
						/>
					</div>
				)
			)}
		</div>
	);
}
