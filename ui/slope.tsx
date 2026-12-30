import { useRef, useState } from "react";
import { show } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import { presses } from "./tip.tsx";
import type { Format, Open, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

export type SlopeProps = Status & {
	readonly label: string;
	readonly rows: readonly {
		readonly id: string;
		readonly label: string;
		readonly from: number;
		readonly to: number;
	}[];
	readonly ends: readonly [string, string];
	readonly value: Format;
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};

const spread = (at: Map<string, number>, gap: number, floor: number) => {
	const sorted = [...at].toSorted((a, b) => a[1] - b[1]);
	for (let i = 1; i < sorted.length; i++) sorted[i]![1] = Math.max(sorted[i]![1], sorted[i - 1]![1] + gap);
	const over = Math.max(0, (sorted.at(-1)?.[1] ?? 0) - floor);
	return new Map(sorted.map(([id, y]) => [id, y - over]));
};

/** Two moments and the change between them. The two that moved most are in colour until one is pointed at. */
export function Slope(props: SlopeProps) {
	const { label, rows, ends, value, selected, onOpen } = props;
	const host = useRef<HTMLDivElement>(null);
	const { width, height } = useSize(host);
	const [over, setOver] = useState<string>();
	const all = rows.flatMap((row) => [row.from, row.to]);
	const [low, high] = [Math.min(...all), Math.max(...all)];
	const y = (v: number) => height - 14 - ((v - low) / (high - low || 1)) * (height - 48);
	const places = (end: "from" | "to") => spread(new Map(rows.map((r) => [r.id, y(r[end])])), 15, height - 10);
	const [left, right] = [places("from"), places("to")];
	const moved = rows.toSorted((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from)).slice(0, 2);
	const focus = over ?? selected;
	const [x1, x2] = [Math.min(150, width * 0.34), width - Math.min(150, width * 0.34)];
	return (
		<State {...props} empty={rows.length === 0 ? (props.empty ?? "Nothing to compare.") : undefined}>
			<div ref={host} className={more.plot} data-kit="slope">
				{width > 0 && (
					// biome-ignore lint/a11y/noSvgWithoutTitle: named by its label; each mark inside has its own name
					<svg width={width} height={height} aria-label={label}>
						<text x={x1} y={12} textAnchor="end" className={css.axisName}>
							{ends[0]}
						</text>
						<text x={x2} y={12} className={css.axisName}>
							{ends[1]}
						</text>
						{rows.map((row) => {
							const lit = focus ? focus === row.id : moved.includes(row);
							const tone = lit ? (row.to < row.from ? css.two : css.one) : css.rest;
							return (
								<g
									key={row.id}
									className={`${onOpen ? css.press : css.mark} ${focus && !lit ? css.faint : ""}`}
									{...presses(
										`${row.label}: ${show(row.from, value)} to ${show(row.to, value)} ${value.unit ?? ""}`,
										onOpen && (() => onOpen(row.id)),
									)}
									onPointerEnter={() => setOver(row.id)}
									onPointerLeave={() => setOver(undefined)}
								>
									<line x1={x1} x2={x2} y1={y(row.from)} y2={y(row.to)} className={more.wide} />
									<line
										x1={x1 + 8}
										x2={x2 - 8}
										y1={y(row.from)}
										y2={y(row.to)}
										className={`${css.line} ${tone}`}
									/>
									<circle cx={x1 + 8} cy={y(row.from)} r={4} className={`${css.dot} ${tone}`} />
									<circle cx={x2 - 8} cy={y(row.to)} r={4} className={`${css.dot} ${tone}`} />
									<text x={x1 - 4} y={left.get(row.id)! + 4} textAnchor="end" className={css.value}>
										{row.label} {show(row.from, value)}
									</text>
									<text x={x2 + 4} y={right.get(row.id)! + 4} className={css.value}>
										{show(row.to, value)} ({show(row.to - row.from, { ...value, signed: true })})
									</text>
								</g>
							);
						})}
					</svg>
				)}
			</div>
		</State>
	);
}
