// Work laid out in time: many pieces in lanes, and one piece with its steps inside each other.
import { Button } from "@earendil-works/elanor-react";
import { useEffect, useRef, useState } from "react";
import { number, show } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import { presses, type Tip, TipBox, tells } from "./tip.tsx";
import type { Open, Status } from "./types.ts";
import { useSize } from "./use-size.ts";
import { type Look, type Word, word } from "./words.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Between two marks: minutes, hours, days, and about a week, a month, a quarter or a year. */
const STEPS = [
	...[5, 15, 30].map((n) => n * MINUTE),
	...[1, 3, 6, 12].map((n) => n * HOUR),
	...[1, 2, 7, 14, 30, 91, 365].map((n) => n * DAY),
];
/** A time as it is written, wherever the reader is: `2026-10-14T16:50` stands at 16:50. */
const moment = (time: string) => Date.parse(`${time.slice(0, 19)}Z`);
export type LanesProps = Status & {
	readonly label: string;
	readonly items: readonly {
		readonly id: string;
		readonly lane: string;
		readonly start: string;
		readonly end: string;
		readonly title: string;
		readonly state?: string;
	}[];
	/** What the states are called, and how each is drawn. */
	readonly states?: readonly Word[];
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
/** Pieces of work in lanes over time. Drag to move along it, and look closer with the buttons. */
export function Lanes(props: LanesProps) {
	const { label, items, states = [], selected, onOpen } = props;
	const host = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	const [tip, setTip] = useState<Tip>();
	const held = useRef<number>(undefined);
	const [begun, done] = [
		Math.min(...items.map((item) => moment(item.start))),
		Math.max(...items.map((item) => moment(item.end))),
	];
	// Whole days, or whole hours where it is all within two days.
	const whole = done - begun > 2 * DAY ? DAY : HOUR;
	const first = Math.floor(begun / whole) * whole;
	const last = Math.max(first + whole, Math.ceil(done / whole) * whole);
	const least = Math.min(3 * HOUR, (last - first) / 8);
	const [view, setView] = useState<readonly [number, number]>();
	const [from, to] = view ?? [first, last];
	const lanes = [...new Set(items.map((item) => item.lane))];
	const letters = Math.max(0, ...lanes.map((lane) => lane.length));
	const LEFT = Math.min(width * 0.35, Math.max(60, letters * 6.6 + 14));
	const fits = Math.floor((LEFT - 10) / 6.4);
	const LANE = 34;
	const foot = 20 + lanes.length * LANE;
	const x = (at: number) => LEFT + ((at - from) / (to - from)) * (width - LEFT - 24);
	const look = (start: number, long: number) => {
		const kept = Math.min(last - first, Math.max(least, long));
		const at = Math.max(first, Math.min(last - kept, start));
		setView([at, at + kept]);
	};
	const closer = (by: number) => {
		const open = items.find((item) => item.id === selected);
		const middle = open ? moment(open.start) : (from + to) / 2;
		look(middle - ((to - from) * by) / 2, (to - from) * by);
	};
	const step = STEPS.find((s) => (width - LEFT) / ((to - from) / s) > 62) ?? STEPS.at(-1)!;
	const marks: number[] = [];
	for (let at = Math.ceil(from / step) * step; at <= to; at += step) marks.push(at);
	return (
		<State {...props} empty={items.length === 0 ? (props.empty ?? "Nothing took any time.") : undefined}>
			<div data-kit="lanes">
				<div className={more.legend}>
					<Button hierarchy="secondary" density="compact" aria-label="Closer" onClick={() => closer(0.5)}>
						+
					</Button>
					<Button hierarchy="secondary" density="compact" aria-label="Further" onClick={() => closer(2)}>
						−
					</Button>
					{[
						{ name: "All", long: last - first },
						{ name: "30 days", long: 30 * DAY },
						{ name: "3 days", long: 3 * DAY },
						{ name: "1 day", long: DAY },
					]
						.filter(({ name, long }) => name === "All" || long < last - first)
						.map(({ name, long }) => (
							<button
								key={name}
								type="button"
								aria-pressed={to - from === long}
								onClick={() => look(last - long, long)}
							>
								{name}
							</button>
						))}
					{states.map((state) => (
						<span key={state.id}>
							<svg width={12} height={12} aria-hidden="true">
								<Piece look={state.look} x={2} y={0} w={8} h={12} />
							</svg>
							{state.label ?? state.id}
						</span>
					))}
				</div>
				<div ref={host} className={more.lanes}>
					{width > 0 && (
						// biome-ignore lint/a11y/noSvgWithoutTitle: named by its label; each mark inside has its own name
						<svg
							width={width}
							height={foot + 22}
							aria-label={label}
							onPointerDown={(event) => {
								if ((event.target as Element).closest("[role=button]")) return;
								event.currentTarget.setPointerCapture(event.pointerId);
								held.current = event.clientX;
							}}
							onPointerMove={(event) => {
								if (held.current === undefined) return;
								const by = ((event.clientX - held.current) / (width - LEFT)) * (to - from);
								held.current = event.clientX;
								look(from - by, to - from);
							}}
							onPointerUp={() => {
								held.current = undefined;
							}}
						>
							<rect width={width} height={foot} className={css.hit} />
							{marks.map((at) => {
								const said = new Date(at).toISOString();
								const midnight = said.slice(11, 16) === "00:00";
								return (
									<g key={at}>
										<line x1={x(at)} x2={x(at)} y1={8} y2={foot} className={css.rule} />
										<text x={x(at)} y={foot + 15} textAnchor="middle" className={css.axis}>
											{midnight ? show(said, { kind: "date" }).slice(0, -5) : said.slice(11, 16)}
										</text>
									</g>
								);
							})}
							{lanes.map((lane, i) => (
								<g key={lane}>
									<text x={0} y={20 + i * LANE + 16} className={css.value}>
										<title>{lane}</title>
										{lane.length > fits ? `${lane.slice(0, fits - 1)}…` : lane}
									</text>
									{items
										.filter((item) => item.lane === lane)
										.map((item) => {
											// What began before the part in view starts at its edge.
											const [a, b] = [Math.max(LEFT, x(moment(item.start))), x(moment(item.end))];
											if (b < LEFT || a > width) return null;
											const w = Math.max(5, b - a);
											const state = item.state === undefined ? undefined : word(states, item.state);
											return (
												<g
													key={item.id}
													className={`${onOpen ? css.press : css.mark} ${selected === item.id ? more.picked : ""}`}
													{...presses(
														[lane, item.title, show(item.start, { kind: "time" }), state?.label]
															.filter(Boolean)
															.join(", "),
														onOpen && (() => onOpen(item.id)),
													)}
													{...tells(setTip, {
														x: a + w / 2,
														y: 20 + i * LANE,
														title: item.title,
														says: [
															["From", show(item.start, { kind: "time" })],
															["To", show(item.end, { kind: "time" })],
															...(state ? [["State", state.label] as const] : []),
														],
													})}
												>
													<rect
														x={a - 3}
														y={20 + i * LANE}
														width={w + 6}
														height={24}
														className={css.hit}
													/>
													<Piece look={state?.look ?? "plain"} x={a} y={22 + i * LANE} w={w} h={20} />
												</g>
											);
										})}
								</g>
							))}
						</svg>
					)}
					<TipBox tip={tip} width={width} />
				</div>
			</div>
		</State>
	);
}
/** Its shape says how it went, as well as its colour. */
function Piece({ look, x, y, w, h }: { look: Look; x: number; y: number; w: number; h: number }) {
	if (look === "none") return <path d={`M${x + w / 2},${y + 2}v${h - 4}`} className={more.missed} />;
	const tone = look === "bad" ? more.failed : look === "hollow" ? `${css.one} ${css.hollow}` : css.one;
	return (
		<>
			<rect x={x} y={y} width={w} height={h} rx={1.5} className={tone} />
			{look === "bad" && <circle cx={x + w / 2} cy={y + h / 2} r={1.6} className={more.hole} />}
		</>
	);
}

export type Span = {
	readonly id: string;
	readonly parent?: string;
	readonly title: string;
	readonly kind: string;
	/** Seconds from the start. */
	readonly from: number;
	readonly to: number;
	readonly state?: string;
	/** A few words about it. */
	readonly note?: string;
	/** What went into it, and what came out. */
	readonly input?: string;
	readonly output?: string;
};
export type TraceProps = Status & {
	readonly label: string;
	readonly spans: readonly Span[];
	/** What the states are called, and how each is drawn. */
	readonly states?: readonly Word[];
};
/** Seconds, or minutes once there are many. */
const long = (seconds: number) =>
	seconds < 100 ? `${number(seconds, { digits: 1 })} s` : `${number(seconds / 60, { digits: 1 })} min`;

/** One piece of work, step inside step, each where it fell in time. Play it back, or pick a step to read it. */
export function Trace({ label, spans, states = [], ...status }: TraceProps) {
	const end = Math.max(...spans.map((span) => span.to), 0) || 1;
	const state = (span: Span) => (span.state === undefined ? undefined : word(states, span.state));
	const bad = (span: Span) => state(span)?.look === "bad";
	/** What a step is inside of, the nearest first. */
	const around = (span: Span) => {
		const found: string[] = [];
		for (let at = span.parent; at !== undefined && !found.includes(at); at = spans.find((s) => s.id === at)?.parent)
			found.push(at);
		return found;
	};
	const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
	const [picked, setPicked] = useState<string>();
	const [now, setNow] = useState<number>();
	const [playing, setPlaying] = useState(false);
	useEffect(() => {
		if (!playing) return;
		const timer = setInterval(() => {
			setNow((was) => {
				const next = (was ?? 0) + end / 120;
				if (next < end) return next;
				setPlaying(false);
				return undefined;
			});
		}, 60);
		return () => clearInterval(timer);
	}, [playing, end]);
	const shown = spans.filter((span) => !around(span).some((id) => closed.has(id)));
	const parents = new Set(spans.map((span) => span.parent));
	const running = now === undefined ? undefined : spans.findLast((s) => s.parent && s.from <= now);
	const open =
		(running && playing ? running : spans.find((s) => s.id === picked)) ??
		spans.find((s) => bad(s) && !parents.has(s.id));
	const read = open ?? spans.find((s) => s.parent) ?? spans[0];
	return (
		<State {...status} empty={spans.length === 0 ? (status.empty ?? "There are no steps to follow.") : undefined}>
			<div className={css.fill} data-kit="trace">
				<div className={more.scrubber}>
					<Button
						hierarchy="secondary"
						density="compact"
						onClick={() => {
							if (now === undefined) setNow(0);
							setPlaying(!playing);
						}}
					>
						{playing ? "Pause" : "Play"}
					</Button>
					<input
						type="range"
						aria-label="Moment"
						min={0}
						max={end}
						step="any"
						value={now ?? end}
						onChange={(event) => {
							setPlaying(false);
							const at = Number(event.currentTarget.value);
							setNow(at >= end ? undefined : at);
						}}
					/>
					<output className={more.end}>
						{long(now ?? end)} of {long(end)}
					</output>
				</div>
				<div className={more.traced}>
					<ul className={more.spans} aria-label={label}>
						{shown.map((span) => {
							const has = parents.has(span.id);
							const todo = now !== undefined && span.from > now;
							const until = Math.min(span.to, now ?? end);
							return (
								<li key={span.id} data-todo={todo || undefined}>
									{has ? (
										<button
											type="button"
											className={more.unfold}
											aria-expanded={!closed.has(span.id)}
											aria-label={`${span.title}, steps`}
											onClick={() => {
												const next = new Set(closed);
												if (!next.delete(span.id)) next.add(span.id);
												setClosed(next);
											}}
										>
											{closed.has(span.id) ? "▸" : "▾"}
										</button>
									) : (
										<span />
									)}
									<button
										type="button"
										className={more.span}
										aria-pressed={read?.id === span.id}
										onClick={() => {
											setPlaying(false);
											setPicked(span.id);
										}}
									>
										<span
											className={`${css.cut} ${has ? css.heading : ""}`}
											// Only the name moves in: the bars share one scale.
											style={{ paddingInlineStart: `${around(span).length * 12}px` }}
										>
											{span.title}
										</span>
										<span className={more.lane}>
											<i
												data-kind={bad(span) ? "failed" : has ? "stage" : state(span)?.look}
												style={{
													insetInlineStart: `${(span.from / end) * 100}%`,
													inlineSize: `${(Math.max(0, until - span.from) / end) * 100}%`,
												}}
											/>
										</span>
										<span className={`${more.end} ${bad(span) ? css.negative : css.quiet}`}>
											{bad(span) && `${state(span)!.label}, `}
											{long(span.to - span.from)}
										</span>
									</button>
								</li>
							);
						})}
					</ul>
					{read && (
						<section className={more.reading} aria-label={read.title}>
							<h3 className={css.heading}>{read.title}</h3>
							<p className={css.quiet}>
								{[read.kind, long(read.to - read.from), state(read)?.label, read.note]
									.filter(Boolean)
									.join(", ")}
							</p>
							{read.input && <pre>{read.input}</pre>}
							{read.output && <p className={bad(read) ? css.negative : undefined}>{read.output}</p>}
						</section>
					)}
				</div>
			</div>
		</State>
	);
}
