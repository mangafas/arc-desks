import { Button } from "@earendil-works/elanor-react";
import { useState } from "react";
import { Fit } from "./fit.tsx";
import { number, show } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { type Choosing, scores } from "./scores.ts";
import { State } from "./state.tsx";
import type { Open, Status } from "./types.ts";

export type CompareProps = Status &
	Choosing & {
		readonly label: string;
		readonly selected?: string | undefined;
		readonly onOpen?: Open | undefined;
	};

const WEIGHTS = ["Ignore", "Counts", "Counts double"];

/** Options side by side. The best on each line is marked, and a reader says how much each line counts. */
export function Compare(props: CompareProps) {
	const { label, options, criteria, values, selected, onOpen } = props;
	const [weights, setWeights] = useState<{ readonly [criterion: string]: number | undefined }>({});
	const [own, setOwn] = useState<string>();
	const chosen = selected ?? own;
	const score = scores(props, weights);
	const top = Math.max(...score.values());
	return (
		<State
			{...props}
			empty={options.length === 0 ? (props.empty ?? "There is nothing to choose between.") : undefined}
		>
			<div className={css.whole} data-kit="compare">
				<Fit>
					<table
						className={more.compare}
						aria-label={label}
						style={{ minInlineSize: `${150 + options.length * 62}px` }}
					>
						<thead>
							<tr>
								<td />
								{options.map((option) => (
									<th key={option.id} scope="col" data-chosen={chosen === option.id || undefined}>
										{option.label}
										<small className={css.quiet}>{option.note}</small>
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{criteria.map((c) => {
								const every = options.map((o) => values[o.id]?.[c.id]).filter((v) => typeof v === "number");
								const best = c.better && (c.better === "low" ? Math.min(...every) : Math.max(...every));
								const weight = weights[c.id] ?? 1;
								return (
									<tr key={c.id} data-off={weight === 0 || undefined}>
										<th scope="row">
											{c.label}
											{c.unit && <span className={css.quiet}> · {c.unit}</span>}
											{c.better && (
												<button
													type="button"
													className={more.weight}
													aria-label={`${c.label}: ${WEIGHTS[weight]}. Press to change`}
													onClick={() => setWeights({ ...weights, [c.id]: (weight + 1) % 3 })}
												>
													{WEIGHTS[weight]}
												</button>
											)}
										</th>
										{options.map((option) => {
											const value = values[option.id]?.[c.id];
											return (
												<td key={option.id} data-chosen={chosen === option.id || undefined}>
													{show(value, c)}
													{best !== undefined && value === best && <span className={more.best}>Best</span>}
												</td>
											);
										})}
									</tr>
								);
							})}
							<tr>
								<th scope="row">Score of 100</th>
								{options.map((option) => {
									const own = score.get(option.id)!;
									return (
										<td key={option.id} data-chosen={chosen === option.id || undefined}>
											<strong>{number(own)}</strong>
											<span className={more.track} aria-hidden="true">
												<span
													data-state={own < top ? "quiet" : undefined}
													style={{ inlineSize: `${own}%` }}
												/>
											</span>
										</td>
									);
								})}
							</tr>
							<tr>
								<th scope="row" />
								{options.map((option) => (
									<td key={option.id} data-chosen={chosen === option.id || undefined}>
										<Button
											hierarchy={chosen === option.id ? "primary" : "secondary"}
											density="compact"
											aria-pressed={chosen === option.id}
											onClick={() => {
												setOwn(chosen === option.id ? undefined : option.id);
												onOpen?.(option.id);
											}}
										>
											{chosen === option.id ? "Chosen" : "Choose"}
										</Button>
									</td>
								))}
							</tr>
						</tbody>
					</table>
				</Fit>
			</div>
		</State>
	);
}
