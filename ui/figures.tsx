import { isRed, show } from "./format.ts";
import { Help } from "./help.tsx";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import { Spark } from "./tiles.tsx";
import type { Format, Json, Open, Status } from "./types.ts";

export type Figure = Format & {
	readonly id: string;
	readonly label: string;
	readonly value?: Json | undefined;
	readonly note?: string | undefined;
	/** What the name means: a tooltip on it. */
	readonly help?: string | undefined;
	/** What it was before, the oldest first: a small line under it. */
	readonly trail?: readonly (number | null)[] | undefined;
	/** Out of line: it is orange. */
	readonly flag?: boolean | undefined;
};
export type FiguresProps = Status & {
	readonly label: string;
	readonly items: readonly Figure[];
	/** Each in a box of its own, all as wide. As `steps` an arrow leads from one to the next. */
	readonly boxes?: "plain" | "steps";
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};

/** A strip of numbers, the ones to know before anything else. */
export function Figures({ label, items, boxes, selected, onOpen, ...status }: FiguresProps) {
	return (
		<State {...status} empty={items.length === 0 ? (status.empty ?? "No figures.") : undefined}>
			<dl className={css.figures} aria-label={label} data-kit="figures" data-boxes={boxes}>
				{items.map(({ id, label: name, value, note, help, trail, flag, ...format }) => {
					const said = (
						<span className={flag || isRed(value, format) ? css.negative : undefined}>{show(value, format)}</span>
					);
					return (
						<div key={id} className={trail && more.trailed}>
							<dt className={css.quiet}>
								<Help says={help}>{name}</Help>
							</dt>
							<dd>
								{onOpen ? (
									<button
										type="button"
										className={css.plain}
										aria-pressed={selected === id}
										onClick={() => onOpen(id)}
									>
										{said}
									</button>
								) : (
									said
								)}
								{format.unit && <small className={css.quiet}>{format.unit}</small>}
								{note && <small className={css.quiet}>{note}</small>}
							</dd>
							{trail && <Spark values={trail} />}
						</div>
					);
				})}
			</dl>
		</State>
	);
}
