import { type PointerEvent, useRef, useState } from "react";
import { Chart, type ChartProps } from "./chart.tsx";
import { day, stretches } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { useSize } from "./use-size.ts";

export type WindowedProps = Omit<ChartProps, "mark"> & {
	/** Lengths to jump to, counted in steps back from the end. */
	readonly spans?: readonly { readonly label: string; readonly steps: number }[];
};
/** Lines over time, with the whole of it small beneath. Drag there to look closer at a part. */
export function Windowed({ spans = [], ...props }: WindowedProps) {
	const { rows, x, y, series } = props;
	const host = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	const steps = [...new Set(rows.map((row) => String(row[x.id])))].toSorted();
	const last = Math.max(0, steps.length - 1);
	const [kept, setKept] = useState<readonly [number, number]>();
	const [from, to] = kept ?? [0, last];
	const start = useRef(0);
	const grip = useRef<"new" | "move">("new");
	const HEIGHT = 44;
	const values = rows.flatMap((row) => (typeof row[y.id] === "number" ? [Number(row[y.id])] : []));
	const [low, high] = [Math.min(...values), Math.max(...values)];
	const at = (i: number) => (i / Math.max(1, last)) * width;
	const names = series ? [...new Set(rows.map((row) => String(row[series])))] : [""];
	const shown = rows.filter(
		(row) => String(row[x.id]) >= (steps[from] ?? "") && String(row[x.id]) <= (steps[to] ?? ""),
	);
	const stepAt = (event: PointerEvent) => {
		const px = event.clientX - host.current!.getBoundingClientRect().left;
		return Math.max(0, Math.min(last, Math.round((px / width) * last)));
	};
	const nudge = (by: number) => {
		const held = Math.max(-from, Math.min(last - to, by));
		setKept([from + held, to + held]);
	};
	return (
		<div className={css.fill} data-kit="windowed">
			{spans.length > 0 && (
				<div className={more.legend}>
					{spans.map((span) => (
						<button
							key={span.label}
							type="button"
							aria-pressed={from === Math.max(0, last - span.steps) && to === last}
							onClick={() => setKept([Math.max(0, last - span.steps), last])}
						>
							{span.label}
						</button>
					))}
					{steps.length > 0 && (
						<span className={css.quiet}>
							{day(steps[from]!)} to {day(steps[to]!)}
						</span>
					)}
				</div>
			)}
			<Chart {...props} rows={shown} mark="line" />
			<div
				ref={host}
				className={more.brush}
				role="slider"
				tabIndex={0}
				aria-label="Part shown: arrow keys move it, plus and minus change its length"
				aria-valuemin={0}
				aria-valuemax={last}
				aria-valuenow={from}
				aria-valuetext={steps.length > 0 ? `${day(steps[from]!)} to ${day(steps[to]!)}` : ""}
				onKeyDown={(event) => {
					const { key } = event;
					if (key === "ArrowLeft") nudge(-5);
					else if (key === "ArrowRight") nudge(5);
					else if (key === "-") setKept([Math.min(from + 5, to - 5), to]);
					else if (key === "+") setKept([Math.max(0, from - 5), to]);
					else return;
					event.preventDefault();
				}}
				onPointerDown={(event) => {
					event.currentTarget.setPointerCapture(event.pointerId);
					const step = stepAt(event);
					start.current = step;
					grip.current = kept && (from > 0 || to < last) && step > from && step < to ? "move" : "new";
				}}
				onPointerMove={(event) => {
					if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
					const step = stepAt(event);
					if (grip.current === "move") {
						nudge(step - start.current);
						start.current = step;
					} else if (Math.abs(step - start.current) > 3)
						setKept([Math.min(step, start.current), Math.max(step, start.current)]);
				}}
				onDoubleClick={() => setKept(undefined)}
			>
				{width > 0 && (
					<svg width={width} height={HEIGHT} aria-hidden="true">
						{names.map((name) =>
							stretches(
								rows.filter((row) => !series || String(row[series]) === name),
								(row) => typeof row[y.id] === "number",
							).map((some) => (
								<polyline
									key={`${name} ${some[0]![x.id]}`}
									className={`${more.thin} ${[css.one, css.two][names.length === 1 ? 0 : (props.highlight?.indexOf(name) ?? -1)] ?? css.rest}`}
									points={some
										.map(
											(row) =>
												`${at(steps.indexOf(String(row[x.id]))).toFixed(1)},${(HEIGHT - 4 - ((Number(row[y.id]) - low) / (high - low || 1)) * (HEIGHT - 8)).toFixed(1)}`,
										)
										.join(" ")}
								/>
							)),
						)}
						<rect
							x={at(from)}
							y={0.5}
							width={Math.max(2, at(to) - at(from))}
							height={HEIGHT - 1}
							className={more.frame}
						/>
					</svg>
				)}
			</div>
		</div>
	);
}
