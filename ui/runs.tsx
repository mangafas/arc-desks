import { useState } from "react";
import { number, show } from "./format.ts";
import css from "./kit.module.css";
import { State } from "./state.tsx";
import { Text } from "./text.tsx";
import type { Status } from "./types.ts";

export type Run = {
	readonly id: string;
	readonly title: string;
	readonly who: string;
	readonly at: string;
	readonly seconds: number;
	readonly tokens?: number;
	/** Steps that failed. */
	readonly errors?: number;
	readonly status: string;
	readonly answer: string;
	readonly steps: readonly {
		readonly tool: string;
		readonly at: string;
		readonly said: string;
		readonly ok: boolean;
	}[];
};
export type RunsProps = Status & { readonly label: string; readonly runs: readonly Run[]; readonly open?: string };

/** What agents did: the question, how long it took, and, unfolded, the answer and every step to it. */
export function Runs({ label, runs, open, ...status }: RunsProps) {
	const [shown, setShown] = useState(open);
	const longest = Math.max(1, ...runs.map((run) => run.seconds));
	return (
		<State {...status} empty={runs.length === 0 ? (status.empty ?? "No agent has worked on this yet.") : undefined}>
			<ol className={css.runs} aria-label={label} data-kit="runs">
				{runs.map((run) => {
					const unfolded = shown === run.id;
					return (
						<li key={run.id}>
							<button
								type="button"
								className={css.run}
								aria-expanded={unfolded}
								onClick={() => setShown(unfolded ? undefined : run.id)}
							>
								<span className={css.asked}>{run.title}</span>
								<span className={css.quiet}>
									{run.who} · {show(run.at, { kind: "time" })} · {number(run.steps.length)} steps
									{run.tokens !== undefined && ` · ${number(run.tokens)} tokens`}
								</span>
								{run.errors ? (
									<span className={css.warn}>
										{run.errors} {run.errors === 1 ? "step" : "steps"} failed
									</span>
								) : run.status === "completed" ? null : (
									<span className={css.warn}>{run.status}</span>
								)}
								<span className={css.took}>
									<span className={css.meter}>
										<span style={{ inlineSize: `${(run.seconds / longest) * 100}%` }} />
									</span>
									{number(run.seconds)} s
								</span>
							</button>
							{unfolded && (
								<div className={css.unfolded}>
									<Text text={run.answer} />
									<h3 className={css.heading}>Steps</h3>
									<ol className={css.steps}>
										{run.steps.map((step, i) => (
											// biome-ignore lint/suspicious/noArrayIndexKey: a finished run's steps never change
											<li key={i}>
												<span>{step.ok ? step.tool : `${step.tool} failed`}</span>
												<code title={step.said}>{step.said}</code>
											</li>
										))}
									</ol>
								</div>
							)}
						</li>
					);
				})}
			</ol>
		</State>
	);
}
