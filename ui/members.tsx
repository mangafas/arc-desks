import { useRef, useState } from "react";
import { show } from "./format.ts";
import kit from "./kit.module.css";
import css from "./members.module.css";
import { State } from "./state.tsx";
import { type Tip, TipBox, tells } from "./tip.tsx";
import type { Format, Open, Row, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

type Measure = Format & { readonly id: string; readonly label: string };
export type MembersProps = Status & {
	readonly label: string;
	readonly rows: readonly Row[];
	/** The column that names a member, and the one that puts members on one line. */
	readonly name: string;
	readonly group: string;
	/** How long a member is. */
	readonly size: Measure;
	/** The part of it that is filled, and what the rest is called. */
	readonly filled?: Measure;
	readonly rest?: string;
	/** The column with the line's limit, the same in each of its rows. */
	readonly limit?: string;
	/** A column with a few words on what is odd about a member. Those that have it are outlined. */
	readonly mark?: { readonly id: string; readonly label: string };
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
	/** The name of a line was pressed: the id of its first member. */
	readonly onGroup?: Open | undefined;
};

/** Under this many pixels a member's name says nothing. */
const NAMED = 34;

/** Every member of every group end to end on one ruler, with the group's limit as a line across it. */
export function Members(props: MembersProps) {
	const { label, rows, name, group, size, filled, rest = "The rest", limit, mark, selected, onOpen, onGroup } = props;
	const host = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	const [tip, setTip] = useState<Tip>();
	const amount = (row: Row, id: string) => Number(row[id] ?? 0);
	const groups = [...Map.groupBy(rows, (row) => String(row[group]))].map(([title, some]) => {
		const most = limit === undefined ? null : some[0]![limit];
		let end = 0;
		const parts = some.map((row) => {
			const from = end;
			end += amount(row, size.id);
			return { row, from };
		});
		return { title, parts, total: end, most: typeof most === "number" ? most : null };
	});
	const furthest = Math.max(...groups.map(({ total, most }) => Math.max(total, most ?? 0))) || 1;
	const narrow = width < 600;
	// As wide as the longest name, as far as that leaves room for the lines.
	const longest = Math.max(0, ...groups.map(({ title }) => title.length)) * 7.4 + 14;
	const names = Math.min(Math.max(longest, narrow ? 110 : 140), narrow ? width * 0.46 : 190);
	const ruler = Math.max(0, width - names - (narrow ? 0 : 176));
	const along = (value: number) => (value / furthest) * ruler;
	return (
		<State {...props} empty={rows.length === 0 ? (props.empty ?? "Nothing to show.") : undefined}>
			<div ref={host} className={css.members} data-kit="members">
				<ul className={css.key} aria-label="Key">
					<li>
						<i className={css.full} /> {(filled ?? size).label}
						{size.unit && `, ${size.unit}`}
					</li>
					{filled && (
						<li>
							<i /> {rest}
						</li>
					)}
					{limit !== undefined && (
						<li>
							<i className={css.line} /> Limit
						</li>
					)}
					{mark && (
						<li>
							<i className={css.odd} /> {mark.label}
						</li>
					)}
				</ul>
				<ul className={css.groups} aria-label={label}>
					{groups.map(({ title, parts, total, most }) => {
						const over = most !== null && total > most;
						return (
							<li key={title} data-over={over || undefined}>
								<span className={css.name} style={{ inlineSize: `${names}px` }} title={title}>
									{onGroup ? (
										<button
											type="button"
											className={kit.link}
											onClick={() => onGroup(String(parts[0]!.row.id))}
										>
											{title}
										</button>
									) : (
										title
									)}
								</span>
								<div className={css.ruler} style={{ inlineSize: `${ruler}px` }}>
									{parts.map(({ row, from }) => {
										const id = String(row.id);
										const said = String(row[name]);
										const odd = mark && row[mark.id] ? String(row[mark.id]) : undefined;
										const long = along(amount(row, size.id));
										const part = filled ? amount(row, filled.id) / (amount(row, size.id) || 1) : 1;
										const says = [size, ...(filled ? [filled] : [])].map(
											(m) => [m.label, `${show(row[m.id], m)} ${m.unit ?? ""}`] as const,
										);
										return (
											<button
												key={id}
												type="button"
												className={css.member}
												data-odd={odd ? true : undefined}
												disabled={!onOpen}
												aria-pressed={selected === id}
												aria-label={[said, show(row[size.id], size), odd].filter(Boolean).join(", ")}
												style={{
													insetInlineStart: `${along(from)}px`,
													inlineSize: `${Math.max(2, long - 2)}px`,
												}}
												{...tells(setTip, {
													x: names + along(from) + long / 2,
													y: 0,
													title: said,
													says: [...says, ...(odd && mark ? [[mark.label, odd] as const] : [])],
												})}
												onClick={() => onOpen?.(id)}
											>
												<span className={css.part} style={{ inlineSize: `${Math.min(1, part) * 100}%` }} />
												{long > NAMED && <span className={css.said}>{said}</span>}
											</button>
										);
									})}
									{most !== null && (
										<i className={css.limit} style={{ insetInlineStart: `${along(most)}px` }} />
									)}
								</div>
								{!narrow && (
									<span className={css.sum}>
										{show(total, size)}
										{most !== null && <span className={kit.quiet}> of {show(most, size)}</span>}
										{over && <strong>Over by {show(total - most, size)}</strong>}
									</span>
								)}
							</li>
						);
					})}
				</ul>
				<TipBox tip={tip} width={width} />
			</div>
		</State>
	);
}
