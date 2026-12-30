import more from "./cells.module.css";
import css from "./kit.module.css";
import { State } from "./state.tsx";
import type { Open, Row, Status } from "./types.ts";
import { type Word, word } from "./words.ts";

export type Cell = {
	readonly id: string;
	/** The line it stands in. */
	readonly group: string;
	/** What it is, within its line: those of one kind stand together. */
	readonly kind: string;
	readonly state: string;
	readonly label: string;
	/** The row that stands for the whole line. Its `note` is said at the end of it, its `state` marks the line. */
	readonly head?: boolean | undefined;
	readonly note?: string | undefined;
};
export type CellsProps = Status & {
	readonly label: string;
	readonly cells: readonly Cell[];
	readonly states: readonly Word[];
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};

/** Every member of a whole as one equal cell, a line for each group: how much of each is in which state. */
export function Cells({ label, cells, states, selected, onOpen, ...status }: CellsProps) {
	const heads = cells.filter((cell) => cell.head);
	const members = Map.groupBy(
		cells.filter((cell) => !cell.head),
		(cell) => cell.group,
	);
	const lines = [...new Set([...heads.map((head) => head.group), ...members.keys()])];
	const chosen = cells.find((cell) => cell.id === selected)?.group;
	const said = (cell: Cell) => word(states, cell.state);
	const counted = (id: string) => cells.filter((cell) => !cell.head && cell.state === id).length;
	return (
		<State {...status} empty={cells.length === 0 ? (status.empty ?? "Nothing to count.") : undefined}>
			<div className={more.cells} data-kit="cells">
				<p className={more.legend}>
					{states.map((state) => (
						<span key={state.id}>
							<i className={more.cell} data-look={state.look} />
							{state.label ?? state.id} <b>{counted(state.id)}</b>
						</span>
					))}
				</p>
				<ul aria-label={label}>
					{lines.map((line) => {
						const head = heads.find((one) => one.group === line);
						const kinds = Map.groupBy(members.get(line) ?? [], (cell) => cell.kind);
						return (
							<li key={line} data-faded={(chosen !== undefined && chosen !== line) || undefined}>
								<button
									type="button"
									className={css.plain}
									disabled={!onOpen || !head}
									aria-pressed={head && onOpen ? selected === head.id : undefined}
									onClick={() => head && onOpen?.(head.id)}
								>
									{head?.label ?? line}
								</button>
								<div className={more.kinds}>
									{[...kinds].map(([kind, some]) => (
										<span key={kind} className={more.kind}>
											<small>{kind}</small>
											{some.map((cell) => (
												<button
													key={cell.id}
													type="button"
													className={more.cell}
													data-look={said(cell).look}
													disabled={!onOpen}
													aria-pressed={onOpen ? selected === cell.id : undefined}
													aria-label={`${cell.label}: ${said(cell).label}`}
													title={[cell.label, cell.note ?? said(cell).label].join("\n")}
													onClick={() => onOpen?.(cell.id)}
												/>
											))}
										</span>
									))}
								</div>
								<span className={more.note} data-look={head && said(head).look}>
									{head?.note}
								</span>
							</li>
						);
					})}
				</ul>
			</div>
		</State>
	);
}

/** The rows as cells: `fits` has said that they are. */
export const cellsOf = (rows: readonly Row[]) => rows as unknown as readonly Cell[];
