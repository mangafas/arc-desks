import { type CSSProperties, useRef, useState } from "react";
import { Fit } from "./fit.tsx";
import { show } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { shadeEnd } from "./outlier.ts";
import { State } from "./state.tsx";
import { shade } from "./tip.tsx";
import type { Format, Open, Row, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

export type HeatmapProps = Status & {
	readonly label: string;
	readonly rows: readonly Row[];
	/** The columns that name a cell's row and its column. */
	readonly row: string;
	readonly column: string;
	readonly value: Format & { readonly id: string; readonly label: string };
	/** Names in the order to show them; what is left out keeps the order it came in. */
	readonly order?: { readonly rows?: readonly string[]; readonly columns?: readonly string[] };
	/** Two hues, either side of zero. One hue if left out. */
	readonly diverging?: boolean;
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};

const names = (rows: readonly Row[], column: string, order: readonly string[] = []) => {
	const found = [...new Set(rows.map((row) => String(row[column])))];
	return [...order.filter((name) => found.includes(name)), ...found.filter((name) => !order.includes(name))];
};

/** Two sets of names against each other, a shade in every cell. Pointing at a cell marks its row and column. */
export function Heatmap(props: HeatmapProps) {
	const { label, rows, row, column, value, order, diverging = false, selected, onOpen } = props;
	const [over, setOver] = useState<readonly [string, string]>();
	const host = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	const down = names(rows, row, order?.rows);
	const across = names(rows, column, order?.columns);
	const at = new Map(rows.map((r) => [`${r[row]}|${r[column]}`, r]));
	const amounts = rows.map((r) => r[value.id]).filter((v) => typeof v === "number");
	const largest = Math.max(0, ...amounts.map(Math.abs));
	const most = shadeEnd(amounts);
	const past = largest > most;
	const letters = (some: readonly string[]) => Math.max(0, ...some.map((name) => name.length));
	const first = Math.min(170, Math.max(64, letters(down) * 6.8 + 12));
	const held = (count: number) => Math.min(96, Math.max(40, count * 6.8 + 10));
	const numbers = held(letters(amounts.map((v) => show(v, value))));
	const wide = (each: number) => first + across.length * (each + 2);
	// Where there is little room the columns' names stand on their side, then the numbers go and the shades stay. The rest
	// is zoomed out.
	const level = Math.max(numbers, held(letters(across)));
	const short = (each: number) => width > 0 && wide(each) * 0.75 > width;
	const turned = short(level) && letters(across) > 1;
	const bare = short(numbers);
	const least = wide(bare ? 14 : turned ? numbers : level);
	const unit = value.unit ? ` ${value.unit}` : "";
	return (
		<State {...props} empty={rows.length === 0 ? (props.empty ?? "Nothing to compare.") : undefined}>
			<div ref={host} className={css.whole} data-kit="heatmap">
				<Fit>
					<table
						className={more.heat}
						data-turned={turned || undefined}
						data-bare={bare || undefined}
						aria-label={label}
						style={{ "--first": `${first}px`, minInlineSize: `${least}px` } as CSSProperties}
						onPointerLeave={() => setOver(undefined)}
					>
						<thead>
							<tr>
								<td className={more.names} />
								{across.map((name) => (
									<th key={name} scope="col" title={name} data-over={over?.[1] === name || undefined}>
										<span>{name}</span>
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{down.map((name) => (
								<tr key={name}>
									<th
										scope="row"
										className={more.names}
										title={name}
										data-over={over?.[0] === name || undefined}
									>
										{name}
									</th>
									{across.map((other) => {
										const cell = at.get(`${name}|${other}`);
										const amount = cell?.[value.id];
										if (!cell || typeof amount !== "number") return <td key={other} className={more.none} />;
										const id = String(cell.id);
										return (
											<td key={other}>
												<button
													type="button"
													{...shade(amount, most, diverging, past)}
													className={more.shade}
													aria-label={`${name}, ${other}: ${show(amount, value)}${unit}`}
													title={bare ? `${name}, ${other}: ${show(amount, value)}${unit}` : undefined}
													aria-pressed={onOpen ? selected === id : undefined}
													disabled={!onOpen}
													onPointerEnter={() => setOver([name, other])}
													onFocus={() => setOver([name, other])}
													onBlur={() => setOver(undefined)}
													onClick={() => onOpen?.(id)}
												>
													{!bare && show(amount, value)}
												</button>
											</td>
										);
									})}
								</tr>
							))}
						</tbody>
					</table>
				</Fit>
				<p className={more.scale}>
					<span>{show(diverging ? -most : 0, value)}</span>
					<span className={more.ramp} data-diverging={diverging || undefined} aria-hidden="true" />
					<span>{show(most, value)}</span>
					<span className={css.quiet}>
						{value.label}
						{value.unit && ` · ${value.unit}`}
						{past && `. Past ${show(most, value)}, up to ${show(largest, value)}, in the strongest shade`}
					</span>
				</p>
			</div>
		</State>
	);
}
