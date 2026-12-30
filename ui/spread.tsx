// What a number could be: many outcomes with a cut to drag, and ranges side by side.
import { type PointerEvent, useMemo, useRef, useState } from "react";
import { number, show, tick, ticks } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import { presses, type Tip, TipBox, tells } from "./tip.tsx";
import type { Format, Open, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

export type DistributionProps = Status & {
	readonly label: string;
	/** Every outcome, in any order. */
	readonly values: readonly number[];
	readonly value: Format & { readonly label: string };
	/** The share of outcomes under the cut at first. */
	readonly cut?: number;
	/** Shares to jump to. */
	readonly cuts?: readonly number[];
	/** What one outcome is, such as "year". */
	readonly each?: string;
};
/** How often each size came up, and a cut to drag: how many lie past it, and what those are on average. */
export function Distribution(props: DistributionProps) {
	const { label, value, cut = 0.5, cuts = [0.5, 0.9, 0.95], each = "of them" } = props;
	const host = useRef<HTMLDivElement>(null);
	const { width, height } = useSize(host);
	const [share, setShare] = useState(cut);
	const sorted = useMemo(() => props.values.toSorted((a, b) => a - b), [props.values]);
	const last = sorted[Math.floor(sorted.length * 0.998)] ?? 1;
	// From zero, unless everything lies far from it.
	const start = sorted[0] ?? 0;
	const marks = ticks(
		start > 0 && start < last * 0.5 ? 0 : start,
		last,
		Math.max(2, Math.min(6, Math.round(width / 80))),
	);
	const [low, high] = [marks[0]!, marks.at(-1)!];
	// Few outcomes in many bins would each stand alone.
	const parts = marks.length - 1;
	const BINS = parts * Math.max(1, Math.round(Math.min(48, Math.max(8, Math.sqrt(sorted.length) * 1.5)) / parts));
	const size = (high - low) / BINS;
	const bins = useMemo(() => {
		const counts = new Array<number>(BINS).fill(0);
		for (const v of sorted) counts[Math.min(BINS - 1, Math.max(0, Math.floor((v - low) / size)))]!++;
		return counts;
	}, [sorted, low, size, BINS]);
	const box = { left: 8, right: width - 24, top: 20, bottom: height - 40 };
	const x = (v: number) => box.left + ((Math.min(v, high) - low) / (high - low)) * (box.right - box.left);
	// One bin can hold most outcomes; a square root keeps the tail in sight.
	const most = Math.max(1, ...bins);
	const some = bins.filter((count) => count > 0).toSorted((a, b) => a - b);
	const root = most > 12 * (some[Math.floor(some.length / 2)] ?? 1);
	const tall = (count: number) => (root ? Math.sqrt(count / most) : count / most) * (box.bottom - box.top);
	const index = Math.min(sorted.length - 1, Math.floor(share * sorted.length));
	const at = sorted[index] ?? 0;
	const past = sorted.slice(sorted.findLastIndex((v) => v <= at) + 1);
	const under = 1 - past.length / Math.max(1, sorted.length);
	const mean = past.reduce((a, b) => a + b, 0) / Math.max(1, past.length);
	const drag = (event: PointerEvent) => {
		if (event.type === "pointermove" && !event.currentTarget.hasPointerCapture(event.pointerId)) return;
		const px = event.clientX - host.current!.getBoundingClientRect().left;
		const wanted = low + ((px - box.left) / (box.right - box.left)) * (high - low);
		const first = sorted.findIndex((v) => v >= wanted);
		setShare(Math.min(0.999, Math.max(0.001, (first < 0 ? sorted.length : first) / sorted.length)));
	};
	const unit = value.unit ? ` ${value.unit}` : "";
	return (
		<State {...props} empty={sorted.length === 0 ? (props.empty ?? "No outcomes.") : undefined}>
			<div className={css.fill} data-kit="distribution">
				<div className={more.legend}>
					{cuts.map((c) => (
						<button key={c} type="button" aria-pressed={Math.abs(share - c) < 0.0005} onClick={() => setShare(c)}>
							{number(c * 100)}%
						</button>
					))}
					<output>
						{number(under * 100, { digits: sorted.length < 200 ? 0 : 1 })}% are{" "}
						<strong>
							{show(at, value)}
							{unit}
						</strong>{" "}
						or less.
						{past.length > 0 &&
							` The rest are ${show(mean, value)}${unit} on average, one ${each} in ${number(1 / (1 - under), { digits: under < 0.9 ? 1 : 0 })}.`}
					</output>
				</div>
				<div ref={host} className={more.plot}>
					{width > 0 && (
						// biome-ignore lint/a11y/noSvgWithoutTitle: named by its label; the cut inside is a slider with its own name
						<svg width={width} height={height} aria-label={label}>
							<text x={box.left} y={12} className={css.axisName}>
								{root ? "How often, on a square-root scale" : `How often. The tallest is ${number(most)}`}
							</text>
							{bins.map((count, i) => (
								<rect
									// biome-ignore lint/suspicious/noArrayIndexKey: a bin is its place
									key={i}
									x={x(low + i * size) + 0.5}
									y={box.bottom - tall(count)}
									width={Math.max(1, (box.right - box.left) / BINS - 1)}
									height={tall(count)}
									className={low + (i + 1) * size > at ? css.two : css.one}
								/>
							))}
							<line x1={box.left} x2={box.right} y1={box.bottom} y2={box.bottom} className={css.zero} />
							{marks.map((mark) => (
								<text key={mark} x={x(mark)} y={box.bottom + 15} textAnchor="middle" className={css.axis}>
									{tick(mark, marks[1]! - low)}
								</text>
							))}
							<text x={width / 2} y={height - 6} textAnchor="middle" className={css.axisName}>
								{value.unit ? `${value.label} · ${value.unit}` : value.label}
							</text>
							<line x1={x(at)} x2={x(at)} y1={box.top} y2={box.bottom} className={more.cut} />
							<rect
								x={box.left}
								y={box.top}
								width={Math.max(0, box.right - box.left)}
								height={Math.max(0, box.bottom - box.top)}
								className={`${css.hit} ${more.drag}`}
								onPointerDown={(event) => {
									event.currentTarget.setPointerCapture(event.pointerId);
									drag(event);
								}}
								onPointerMove={drag}
							/>
							<g
								role="slider"
								tabIndex={0}
								aria-label="Cut"
								aria-valuemin={0}
								aria-valuemax={100}
								aria-valuenow={Math.round(share * 100)}
								aria-valuetext={`${show(at, value)}${unit}`}
								className={more.knob}
								onKeyDown={(event) => {
									const step = { ArrowLeft: -0.005, ArrowRight: 0.005 }[event.key];
									if (step === undefined) return;
									event.preventDefault();
									setShare(Math.min(0.999, Math.max(0.001, share + step)));
								}}
							>
								<circle cx={x(at)} cy={box.top} r={6} />
							</g>
						</svg>
					)}
				</div>
			</div>
		</State>
	);
}

export type RangesProps = Status & {
	readonly label: string;
	readonly items: readonly {
		readonly id: string;
		readonly label: string;
		readonly low: number;
		readonly high: number;
		/** Where the likeliest value is. */
		readonly value?: number;
	}[];
	readonly value: Format & { readonly label: string };
	/** Bars out from zero rather than a line with a dot: for how far one lever moves a result. */
	readonly bars?: boolean;
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
/** A range for each name, on one scale. */
export function Ranges(props: RangesProps) {
	const { label, items, value, bars = false, selected, onOpen } = props;
	const host = useRef<HTMLDivElement>(null);
	const { width, height } = useSize(host);
	const [tip, setTip] = useState<Tip>();
	const ends = items.flatMap((item) => [item.low, item.high]);
	const marks = ticks(Math.min(0, ...ends), Math.max(...ends), Math.max(2, Math.round(width / 120)));
	const longest = Math.max(0, ...items.map((item) => item.label.length)) * 6.6 + 14;
	const box = { left: Math.min(width * 0.45, longest), right: width - 20, top: 6, bottom: height - 40 };
	const x = (v: number) => box.left + ((v - marks[0]!) / (marks.at(-1)! - marks[0]!)) * (box.right - box.left);
	const band = (box.bottom - box.top) / Math.max(1, items.length);
	const thick = Math.min(20, band * 0.6);
	const fits = Math.floor((box.left - 12) / 6.4);
	return (
		<State {...props} empty={items.length === 0 ? (props.empty ?? "Nothing to compare.") : undefined}>
			<div
				ref={host}
				className={more.plot}
				style={{ minBlockSize: `calc(${items.length * 26 + 46}px * var(--grow, 0))` }}
				data-kit="ranges"
			>
				{width > 0 && (
					// biome-ignore lint/a11y/noSvgWithoutTitle: named by its label; each mark inside has its own name
					<svg width={width} height={height} aria-label={label}>
						{marks.map((mark) => (
							<g key={mark}>
								<line
									x1={x(mark)}
									x2={x(mark)}
									y1={box.top}
									y2={box.bottom}
									className={mark === 0 ? css.zero : css.rule}
								/>
								<text x={x(mark)} y={box.bottom + 15} textAnchor="middle" className={css.axis}>
									{tick(mark, marks[1]! - marks[0]!)}
								</text>
							</g>
						))}
						{items.map((item, i) => {
							const y = box.top + (i + 0.5) * band;
							const dim = selected !== undefined && selected !== item.id;
							const says = [
								...(item.value === undefined ? [] : [["Middle", show(item.value, value)] as const]),
								["Range", `${show(item.low, value)} to ${show(item.high, value)}`] as const,
							];
							const [a, b] = bars ? [Math.min(0, item.low), Math.max(0, item.high)] : [item.low, item.high];
							return (
								<g
									key={item.id}
									className={`${onOpen ? css.press : css.mark} ${dim ? css.faint : ""}`}
									{...presses(
										`${item.label}, ${says.map((s) => s.join(" ")).join(", ")}`,
										onOpen && (() => onOpen(item.id)),
									)}
									{...tells(setTip, { x: (x(a) + x(b)) / 2, y: y - thick / 2, title: item.label, says })}
								>
									<rect x={0} y={y - band / 2} width={width} height={band} className={css.hit} />
									<text x={box.left - 8} y={y + 4} textAnchor="end" className={css.value}>
										{item.label.length > fits ? `${item.label.slice(0, fits - 1)}…` : item.label}
									</text>
									{bars ? (
										<>
											<rect
												x={x(Math.min(0, item.low))}
												y={y - thick / 2}
												width={x(Math.min(0, item.high)) - x(Math.min(0, item.low))}
												height={thick}
												rx={2}
												className={`${css.one} ${css.hollow}`}
											/>
											<rect
												x={x(Math.max(0, item.low))}
												y={y - thick / 2}
												width={x(Math.max(0, item.high)) - x(Math.max(0, item.low))}
												height={thick}
												rx={2}
												className={css.one}
											/>
										</>
									) : (
										<>
											<line x1={x(a)} x2={x(b)} y1={y} y2={y} className={more.reach} />
											<path d={`M${x(a)},${y - 5}v10M${x(b)},${y - 5}v10`} className={more.reach} />
											{item.value !== undefined && (
												<circle cx={x(item.value)} cy={y} r={6} className={`${css.dot} ${css.one}`} />
											)}
										</>
									)}
								</g>
							);
						})}
						<text x={(box.left + box.right) / 2} y={height - 6} textAnchor="middle" className={css.axisName}>
							{value.unit ? `${value.label} · ${value.unit}` : value.label}
						</text>
					</svg>
				)}
				<TipBox tip={tip} width={width} />
			</div>
		</State>
	);
}
