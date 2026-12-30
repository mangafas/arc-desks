import { useRef } from "react";
import type { Figure } from "./figures.tsx";
import { isRed, show } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import type { Format, Open, Row, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

export type SparkProps = {
	/** In order. `null` is not known, and leaves a gap. */
	readonly values: readonly (number | null)[];
	/** The bounds to draw between, so that several can share them. Its own if left out. */
	readonly low?: number;
	readonly high?: number;
	readonly height?: number;
	readonly quiet?: boolean;
};
/** A line with no axes, for a trend beside a number. */
export function Spark({ values, low, high, height = 28, quiet = false }: SparkProps) {
	const host = useRef<HTMLSpanElement>(null);
	const { width } = useSize(host);
	const known = values.filter((v) => v !== null);
	const [bottom, top] = [low ?? Math.min(...known), high ?? Math.max(...known)];
	const at = (value: number, i: number) =>
		[
			4 + (i / Math.max(1, values.length - 1)) * (width - 8),
			height - 4 - ((value - bottom) / (top - bottom || 1)) * (height - 8),
		] as const;
	const end = values.findLastIndex((v) => v !== null);
	const last = at(values[end] ?? 0, end);
	const path = values
		.map((v, i) => {
			if (v === null) return "";
			const [x, y] = at(v, i);
			return `${i === 0 || values[i - 1] === null ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
		})
		.join("");
	const tone = quiet ? css.rest : css.one;
	return (
		<span ref={host} className={more.spark} style={{ blockSize: `${height}px` }}>
			{width > 0 && known.length > 0 && (
				<svg width={width} height={height} aria-hidden="true">
					<path d={path} className={`${css.line} ${tone}`} />
					<circle cx={last[0]} cy={last[1]} r={3.5} className={`${css.dot} ${tone}`} />
				</svg>
			)}
		</span>
	);
}

export type Tile = Figure & {
	readonly trail: readonly number[];
	readonly change?: number;
	/** Over what the change is, such as "in a week". */
	readonly since?: string;
};
export type TilesProps = Status & {
	readonly label: string;
	readonly items: readonly Tile[];
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
/** Numbers, each with how it got here. */
export function Tiles({ label, items, selected, onOpen, ...status }: TilesProps) {
	return (
		<State {...status} empty={items.length === 0 ? (status.empty ?? "No figures.") : undefined}>
			<ul className={more.tiles} aria-label={label} data-kit="tiles">
				{items.map((item) => (
					<li key={item.id}>
						<button
							type="button"
							className={more.tile}
							disabled={!onOpen}
							aria-pressed={onOpen ? selected === item.id : undefined}
							onClick={() => onOpen?.(item.id)}
						>
							<span className={css.quiet}>{item.label}</span>
							<span className={more.big}>
								<span className={isRed(item.value, item) ? css.negative : undefined}>
									{show(item.value, item)}
								</span>{" "}
								<small className={css.quiet}>{item.unit}</small>
							</span>
							<Spark values={item.trail} />
							{item.change !== undefined && (
								<span className={css.quiet}>
									{show(item.change, { ...item, signed: true })} {item.since}
								</span>
							)}
						</button>
					</li>
				))}
			</ul>
		</State>
	);
}

export type MultiplesProps = Status & {
	readonly label: string;
	readonly rows: readonly Row[];
	/** The column that makes a chart of its own, and the one that is drawn. */
	readonly series: string;
	readonly value: Format & { readonly id: string; readonly label: string };
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
/** The same small chart for every series, all to one scale. */
export function Multiples({ label, rows, series, value, selected, onOpen, ...status }: MultiplesProps) {
	const amount = (row: Row) => (typeof row[value.id] === "number" ? Number(row[value.id]) : null);
	const all = rows.map(amount).filter((v) => v !== null);
	const [low, high] = [Math.min(...all), Math.max(...all)];
	return (
		<State {...status} empty={rows.length === 0 ? (status.empty ?? "Nothing to draw.") : undefined}>
			<ul className={more.multiples} aria-label={label} data-kit="multiples">
				{[...Map.groupBy(rows, (row) => String(row[series]))].map(([name, some]) => {
					const values = some.map(amount);
					return (
						<li key={name}>
							<button
								type="button"
								className={more.tile}
								disabled={!onOpen}
								aria-pressed={onOpen ? selected === name : undefined}
								onClick={() => onOpen?.(name)}
							>
								<span className={more.pair}>
									<span className={css.cut}>{name}</span>
									<span>
										{show(values.at(-1), value)} <small className={css.quiet}>{value.unit}</small>
									</span>
								</span>
								<Spark
									values={values}
									low={low}
									high={high}
									height={52}
									quiet={selected !== undefined && selected !== name}
								/>
							</button>
						</li>
					);
				})}
			</ul>
		</State>
	);
}
