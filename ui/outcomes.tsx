import { Fit } from "./fit.tsx";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import type { Open, Status } from "./types.ts";
import { type Word, word } from "./words.ts";

export type OutcomesProps = Status & {
	readonly label: string;
	/** A row for each try. */
	readonly tries: readonly {
		readonly id: string;
		readonly row: string;
		readonly column: string;
		readonly result: string;
	}[];
	/** What the results are called, and how each is drawn. The filled ones are counted, over all but the absent. */
	readonly states?: readonly Word[];
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
/** Every single result where a row and a column meet, a mark for each, so that a share never hides how few there were. */
export function Outcomes({ label, tries, states = [], selected, onOpen, ...status }: OutcomesProps) {
	const said = (result: string) => word(states, result);
	const rows = [...new Set(tries.map((t) => t.row))];
	const columns = [...new Set(tries.map((t) => t.column))];
	return (
		<State {...status} empty={tries.length === 0 ? (status.empty ?? "Nothing was tried.") : undefined}>
			<div className={css.whole} data-kit="outcomes">
				<div className={more.legend}>
					{states.map((state) => (
						<span key={state.id}>
							<span className={more.result} data-look={state.look} />
							{state.label ?? state.id}
						</span>
					))}
				</div>
				<Fit>
					<table className={more.outcomes} aria-label={label}>
						<thead>
							<tr>
								<td />
								{columns.map((column) => (
									<th key={column} scope="col">
										{column}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{rows.map((row) => (
								<tr key={row}>
									<th scope="row">{row}</th>
									{columns.map((column) => {
										const here = tries.filter((t) => t.row === row && t.column === column);
										return (
											<td key={column}>
												<span>
													{here.map((t, i) => (
														<button
															key={t.id}
															type="button"
															className={more.result}
															data-look={said(t.result).look}
															disabled={!onOpen}
															aria-pressed={onOpen ? selected === t.id : undefined}
															aria-label={`${row}, ${column}, ${i + 1}: ${said(t.result).label}`}
															title={said(t.result).label}
															onClick={() => onOpen?.(t.id)}
														/>
													))}
													<small className={css.quiet}>
														{here.filter((t) => said(t.result).look === "plain").length}/
														{here.filter((t) => said(t.result).look !== "none").length}
													</small>
												</span>
											</td>
										);
									})}
								</tr>
							))}
						</tbody>
					</table>
				</Fit>
			</div>
		</State>
	);
}
