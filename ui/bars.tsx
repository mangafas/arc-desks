// Bars that say more than a length: from one total to the next, against a limit, and in parts.
import { useRef, useState } from "react";
import { Fit } from "./fit.tsx";
import { show, tick, ticks } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import { presses, type Tip, TipBox, tells } from "./tip.tsx";
import type { Format, Open, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

export type BridgeProps = Status & {
	readonly label: string;
	/** In order. A `total` stands on the axis; the rest start where the one before ended. */
	readonly steps: readonly {
		readonly id: string;
		readonly label: string;
		readonly value: number;
		readonly total?: boolean;
	}[];
	readonly value: Format;
};
/** From one total to another, a step for each thing that moved it. The axis is cut so that the steps can be seen. */
export function Bridge(props: BridgeProps) {
	const { label, steps, value } = props;
	const host = useRef<HTMLDivElement>(null);
	const { width, height } = useSize(host);
	const [tip, setTip] = useState<Tip>();
	let level = 0;
	const placed = steps.map((step) => {
		const from = step.total ? 0 : level;
		level = step.total ? step.value : level + step.value;
		return { ...step, from, to: level };
	});
	const ends = placed.flatMap((s) => (s.total ? [s.to] : [s.from, s.to]));
	const [low, high] = [Math.min(...ends), Math.max(...ends)];
	const floor = Math.max(0, low - (high - low) * 0.6);
	const at = (v: number) => height - 28 - ((Math.max(v, floor) - floor) / (high - floor || 1)) * (height - 56);
	const band = width / Math.max(1, steps.length);
	const thick = Math.min(56, band - 12);
	return (
		<State {...props} empty={steps.length === 0 ? (props.empty ?? "Nothing moved.") : undefined}>
			<div ref={host} className={more.plot} data-kit="bridge">
				{width > 0 && (
					// biome-ignore lint/a11y/noSvgWithoutTitle: named by its label; each mark inside has its own name
					<svg width={width} height={height} aria-label={label}>
						{placed.map((step, i) => {
							const x = i * band + (band - thick) / 2;
							const [y1, y2] = [at(step.from), at(step.to)];
							const said = show(step.value, { ...value, signed: !step.total });
							return (
								<g
									key={step.id}
									className={css.mark}
									{...presses(`${step.label}, ${said} ${value.unit ?? ""}`, undefined)}
									{...tells(setTip, {
										x: x + thick / 2,
										y: Math.min(y1, y2),
										title: step.label,
										says: [
											[step.total ? "Total" : "Change", said],
											["Level", show(step.to, value)],
										],
									})}
								>
									<rect x={i * band} y={0} width={band} height={height} className={css.hit} />
									<rect
										x={x}
										y={Math.min(y1, y2)}
										width={thick}
										height={Math.max(2, Math.abs(y1 - y2))}
										rx={2}
										className={step.total ? more.solid : `${css.one} ${step.value < 0 ? css.hollow : ""}`}
									/>
									{step.total && floor > 0 && (
										<path d={`M${x - 3},${height - 40}l${thick + 6},-6`} className={more.cutLine} />
									)}
									{i < placed.length - 1 && (
										<line
											x1={x + thick}
											x2={x + band}
											y1={y2}
											y2={y2}
											className={css.zero}
											strokeDasharray="2 3"
										/>
									)}
									<text x={x + thick / 2} y={Math.min(y1, y2) - 6} textAnchor="middle" className={css.value}>
										{said}
									</text>
									<text x={x + thick / 2} y={height - 10} textAnchor="middle" className={css.axis}>
										{step.label.length * 6.4 > band
											? `${step.label.slice(0, Math.floor(band / 7))}…`
											: step.label}
									</text>
								</g>
							);
						})}
					</svg>
				)}
				<TipBox tip={tip} width={width} />
			</div>
		</State>
	);
}

export type LimitsProps = Status & {
	readonly label: string;
	readonly items: readonly {
		readonly id: string;
		readonly label: string;
		readonly value: number;
		readonly limit: number;
		/** What it was. Marked on the bar when it differs from what it is. */
		readonly before?: number | null | undefined;
		/** Its own share from which it is close, in place of the one for all. */
		readonly near?: number | undefined;
	}[];
	readonly value: Format;
	/** The share of a limit from which it is close. */
	readonly near?: number;
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
/** How much of each limit is used. What is over or close says so in words. */
export function Limits(props: LimitsProps) {
	const { label, items, value, near = 0.9, selected, onOpen } = props;
	const furthest = Math.max(1, ...items.map((item) => Math.max(item.value, item.before ?? item.value) / item.limit));
	return (
		<State {...props} empty={items.length === 0 ? (props.empty ?? "No limits are set.") : undefined}>
			<Fit>
				<ul className={more.limits} aria-label={label} data-kit="limits">
					{items.map((item) => {
						const used = item.value / item.limit;
						const over = used > 1;
						const close = used >= (item.near ?? near);
						const before = item.before === item.value ? null : (item.before ?? null);
						return (
							<li key={item.id}>
								<button
									type="button"
									className={more.limit}
									disabled={!onOpen}
									aria-current={selected === item.id || undefined}
									onClick={() => onOpen?.(item.id)}
								>
									<span className={css.cut}>{item.label}</span>
									<span className={more.track} aria-hidden="true">
										<span
											data-state={over ? "over" : close ? "near" : undefined}
											style={{ inlineSize: `${(used / furthest) * 100}%` }}
										/>
										<i style={{ insetInlineStart: `${(1 / furthest) * 100}%` }} />
										{before !== null && (
											<b style={{ insetInlineStart: `${(before / item.limit / furthest) * 100}%` }} />
										)}
									</span>
									<span className={more.end}>{Math.round(used * 100)}%</span>
									<span className={`${more.end} ${css.quiet}`}>
										{before !== null && `was ${show(before, value)}, now `}
										{show(item.value, value)} of {show(item.limit, value)}
									</span>
									<span className={over ? css.negative : css.quiet}>
										{over ? "Over" : close ? "Close" : ""}
									</span>
								</button>
							</li>
						);
					})}
				</ul>
			</Fit>
		</State>
	);
}

export type StackProps = Status & {
	readonly label: string;
	/** A row for each part of each column. Up to four parts, in the order they first appear. */
	readonly rows: readonly {
		readonly id: string;
		readonly at: string;
		readonly part: string;
		readonly value: number;
	}[];
	readonly value: Format & { readonly label: string };
	readonly across?: string;
	readonly references?: readonly { readonly at: number; readonly label: string }[];
	/** The column that is open. */
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
/** Columns in parts. Pressing a part's name leaves it out, so that the others stand on the axis. */
export function Stack(props: StackProps) {
	const { label, rows, value, across, references = [], selected, onOpen } = props;
	const host = useRef<HTMLDivElement>(null);
	const { width, height } = useSize(host);
	const [tip, setTip] = useState<Tip>();
	const [out, setOut] = useState<ReadonlySet<string>>(new Set());
	const parts = [...new Set(rows.map((row) => row.part))];
	const tones = [more.first, more.second, more.third, more.fourth];
	const columns = [...Map.groupBy(rows, (row) => row.at)].map(([at, some]) => ({
		at,
		parts: parts.flatMap((part) => some.filter((row) => row.part === part && !out.has(part))),
	}));
	const total = (some: readonly { value: number }[]) => some.reduce((all, { value: v }) => all + v, 0);
	const marks = ticks(0, Math.max(1, ...columns.map((c) => total(c.parts)), ...references.map((r) => r.at)), 4);
	const box = { left: 48, right: width - 8, top: 22, bottom: height - (across ? 38 : 24) };
	const y = (v: number) => box.bottom - (v / marks.at(-1)!) * (box.bottom - box.top);
	const band = (box.right - box.left) / Math.max(1, columns.length);
	const thick = Math.min(48, band * 0.7);
	return (
		<State {...props} empty={rows.length === 0 ? (props.empty ?? "Nothing to draw.") : undefined}>
			<div className={css.fill} data-kit="stack">
				<div className={more.legend}>
					{parts.map((part, i) => (
						<button
							key={part}
							type="button"
							aria-pressed={!out.has(part)}
							onClick={() => {
								const next = new Set(out);
								if (!next.delete(part) && next.size < parts.length - 1) next.add(part);
								setOut(next);
							}}
						>
							<i className={tones[i % 4]} />
							{part}
						</button>
					))}
				</div>
				<div ref={host} className={more.plot}>
					{width > 0 && (
						// biome-ignore lint/a11y/noSvgWithoutTitle: named by its label; each mark inside has its own name
						<svg width={width} height={height} aria-label={label}>
							<text x={0} y={12} className={css.axisName}>
								{value.unit ? `${value.label} · ${value.unit}` : value.label}
							</text>
							{marks.map((mark) => (
								<g key={mark}>
									<line x1={box.left} x2={box.right} y1={y(mark)} y2={y(mark)} className={css.rule} />
									<text x={box.left - 8} y={y(mark) + 4} textAnchor="end" className={css.axis}>
										{tick(mark, marks[1]! - marks[0]!)}
									</text>
								</g>
							))}
							{columns.map((column, i) => {
								const middle = box.left + (i + 0.5) * band;
								let base = 0;
								const dim = selected !== undefined && selected !== column.at;
								return (
									<g
										key={column.at}
										className={`${onOpen ? css.press : css.mark} ${dim ? css.faint : ""}`}
										{...presses(
											`${column.at}: ${column.parts.map((p) => `${p.part} ${show(p.value, value)}`).join(", ")}`,
											onOpen && (() => onOpen(column.at)),
										)}
										{...tells(setTip, {
											x: middle,
											y: y(total(column.parts)),
											title: across ? `${across} ${column.at}` : column.at,
											says: [
												...column.parts.toReversed().map((p) => [p.part, show(p.value, value)] as const),
												["Total", show(total(column.parts), value)] as const,
											],
										})}
									>
										<rect
											x={middle - band / 2}
											y={box.top}
											width={band}
											height={box.bottom - box.top}
											className={css.hit}
										/>
										{column.parts.map((p) => {
											const from = base;
											base += p.value;
											const tall = y(from) - y(base);
											return (
												<rect
													key={p.part}
													x={middle - thick / 2}
													y={y(base)}
													width={thick}
													height={Math.max(0, tall - (tall > 3 ? 2 : 0))}
													rx={1.5}
													className={tones[parts.indexOf(p.part) % 4]}
												/>
											);
										})}
										<text x={middle} y={box.bottom + 15} textAnchor="middle" className={css.axis}>
											{column.at}
										</text>
									</g>
								);
							})}
							{references.map((r) => (
								<g key={r.label}>
									<line x1={box.left} x2={box.right} y1={y(r.at)} y2={y(r.at)} className={css.reference} />
									<text x={box.right} y={y(r.at) - 5} textAnchor="end" className={css.axisName}>
										{r.label}
									</text>
								</g>
							))}
							{across && (
								<text
									x={(box.left + box.right) / 2}
									y={height - 5}
									textAnchor="middle"
									className={css.axisName}
								>
									{across}
								</text>
							)}
						</svg>
					)}
					<TipBox tip={tip} width={width} />
				</div>
			</div>
		</State>
	);
}
