import { Button } from "@earendil-works/elanor-react";
import { BACKGROUND_CONTEXT } from "@earendil-works/pi-roam/v1";
import { useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { useContext, useEffect, useState } from "react";
import type { Say } from "../../arc/scripts.ts";
import { BoardAccess } from "../../board.tsx";
import type { Shown } from "../../contract.ts";
import { Diff } from "../../ui/changes.tsx";
import { Icon } from "../../ui/icon.tsx";
import { drawing, type Handed } from "../tile.ts";
import { DECIDE } from "./decide.ts";
import css from "./scripts.module.css";
import spec, { type Script } from "./spec.ts";

/** One with its code, as `kit scripts {name}` gives it. */
type Whole = Script & { readonly source: string; readonly running: string | null };
const INFO = ["info"] as const;
const LONGEST = 4_000;

const day = (at: string) =>
	new Date(at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const said = (problem: unknown) => (problem instanceof Error ? problem.message : String(problem));
const short = (value: unknown) => {
	const text = JSON.stringify(value, null, 2) ?? "";
	return text.length > LONGEST ? `${text.slice(0, LONGEST)}\n… ${text.length - LONGEST} more characters` : text;
};
async function whole(asked: Promise<Shown>): Promise<Whole> {
	const { status, error, value } = await asked;
	const [row] = status === "ok" ? (value as unknown as Whole[]) : [];
	if (!row) throw new Error(error ?? "This script is gone");
	return row;
}

export default drawing(spec, ({ value, options, ask, doing }) => (
	<Scripts scripts={value} back={options.back === true} ask={ask} doing={doing} />
));

function Scripts(
	props: Pick<Handed, "ask" | "doing"> & { readonly scripts: readonly Script[]; readonly back: boolean },
) {
	const { scripts, back, ask, doing } = props;
	const board = useContext(BoardAccess);
	const place = useWorkspace(doing?.place, INFO);
	/** Whoever runs the place. The server asks the same. */
	const admin = place.kind === "ready" && place.held.can.share !== undefined;
	const waiting = scripts.filter(({ state }) => state === "waiting");
	return (
		<div className={css.scripts} data-kit="scripts">
			{back && board?.navigate && (
				<Button hierarchy="tertiary" onClick={() => board.navigate?.("kit.builder/example")}>
					<Icon name="back" />
					All desks
				</Button>
			)}
			<h1>Scripts</h1>
			<p className={css.lead}>
				An agent writes a script to fetch or work out something new. It runs only after an admin approves it here.
				Then any desk in this world can use it.
			</p>
			{scripts.length === 0 && (
				<p className={css.none}>
					No scripts yet. Open the agent beside a desk and ask for one, such as “Make a script that gets the
					weather for a town”.
				</p>
			)}
			{waiting.length > 0 && <h2>{waiting.length} waiting for you</h2>}
			{/* One list, so that one that is approved stays in sight with its answer. */}
			{[...waiting, ...scripts.filter((script) => !waiting.includes(script))].map((script) => (
				<One key={script.name} script={script} ask={ask} admin={admin} beat={board?.beat ?? 0} />
			))}
		</div>
	);
}

const STANDS = { waiting: "Waiting", on: "Approved", off: "Turned off", declined: "Declined" } as const;

function One({
	script,
	ask,
	admin,
	beat,
}: {
	readonly script: Script;
	readonly ask: Handed["ask"];
	readonly admin: boolean;
	readonly beat: number;
}) {
	const { name } = script;
	const access = useContext(BoardAccess)?.can.read;
	const [open, setOpen] = useState(script.state === "waiting");
	const [read, setRead] = useState<Whole>();
	const [busy, setBusy] = useState("");
	const [error, setError] = useState<string>();
	const [tried, setTried] = useState<Shown>();
	useEffect(() => {
		if (script.state === "waiting") setOpen(true);
	}, [script.state]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: read again when something changed, never while a person decides
	useEffect(() => {
		if (!open || busy) return;
		let over = false;
		whole(ask("kit", "scripts", { name })).then(
			(row) => !over && setRead(row),
			(problem) => !over && setError(said(problem)),
		);
		return () => {
			over = true;
		};
	}, [open, name, beat, script.revision]);
	const run = async (what: string, act: () => Promise<void>) => {
		setBusy(what);
		setError(undefined);
		try {
			await act();
		} catch (problem) {
			setError(said(problem));
		} finally {
			setBusy("");
		}
	};
	const attempt = async ({ args }: Script) => {
		setBusy("Running it…");
		setTried(await ask("scripts", name, args));
	};
	const decide = (say: Say) =>
		run("Saving…", async () => {
			if (!read || !access) return;
			const { revision, on, source } = read;
			const args =
				say === "off" ? { name, revision: on, say } : { name, revision, say, ...(say === "approve" && { source }) };
			const now = await whole(access.ask({ ...DECIDE, args }, BACKGROUND_CONTEXT));
			setRead(now);
			setTried(undefined);
			if (say === "approve") await attempt(now);
		});
	const now = read ?? script;
	const changed = read?.running !== undefined && read.running !== null && read.running !== read.source;
	return (
		<article className={css.one} data-script={name} data-state={now.state}>
			<button type="button" className={css.head} aria-expanded={open} onClick={() => setOpen(!open)}>
				<strong>{name}</strong>
				<span>{now.state === "waiting" && now.on !== null ? "Change waiting" : STANDS[now.state]}</span>
				<small>
					Version {now.revision} · {now.by}, {day(now.at)}
				</small>
			</button>
			<p>{now.meaning}</p>
			{open && read && (
				<>
					{changed ? (
						<Diff
							label={name}
							before={read.running!}
							after={read.source}
							names={["Running now", "New version"]}
						/>
					) : (
						<section className={css.code} aria-label={`Code of ${name}`}>
							<pre>{read.source}</pre>
						</section>
					)}
					{Object.keys(read.args).length > 0 && (
						<p>
							First run with <code>{JSON.stringify(read.args)}</code>
						</p>
					)}
					{read.decidedBy && read.state !== "waiting" && (
						<small>
							{STANDS[read.state]} by {read.decidedBy}, {day(read.decidedAt!)}
						</small>
					)}
					{read.state !== "on" && (
						<p className={css.warn}>
							<Icon name="warning" />
							It runs on the computer this Roam is on. It can read and change files there and use the internet.
							Approve it only if you know what it does.
						</p>
					)}
					<div className={css.row}>
						{read.state !== "on" && (
							<Button hierarchy="primary" disabled={!admin || busy !== ""} onClick={() => decide("approve")}>
								Approve and run
							</Button>
						)}
						{read.state === "waiting" && (
							<Button hierarchy="secondary" disabled={!admin || busy !== ""} onClick={() => decide("decline")}>
								Decline
							</Button>
						)}
						{read.on !== null && (
							<>
								{read.state === "on" && (
									<Button
										hierarchy="secondary"
										disabled={busy !== ""}
										onClick={() => run("Running it…", () => attempt(read))}
									>
										Run again
									</Button>
								)}
								<Button hierarchy="secondary" disabled={!admin || busy !== ""} onClick={() => decide("off")}>
									Turn off
								</Button>
							</>
						)}
						{busy && <output>{busy}</output>}
						{!admin && <small>Only an admin here can decide.</small>}
					</div>
				</>
			)}
			{error && (
				<p role="alert" className={css.wrong}>
					{error}
				</p>
			)}
			{open && tried && read?.state === "on" && (
				<section className={css.code} aria-label={`Answer of ${name}`}>
					<small>
						{["ok", "empty"].includes(tried.status)
							? `It answered in ${Math.round(tried.ms)} ms`
							: "It is approved, and failed when it ran. Tell the agent, or turn it off."}
					</small>
					<pre>{tried.error ?? short(tried.value)}</pre>
				</section>
			)}
		</article>
	);
}
