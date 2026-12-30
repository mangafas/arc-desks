import { Button } from "@earendil-works/elanor-react";
import { type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { dates, day, number } from "./format.ts";
import type { Link } from "./graph.tsx";
import kit from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import { APART, lit, mapper, PILL } from "./tube-plan.ts";
import css from "./tubes.module.css";
import type { Open, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

export type Source = { readonly id: string; readonly label: string };
export type Stop = {
	readonly id: string;
	readonly label: string;
	readonly rows?: number | null;
	/** What is wrong with it, in a word or two. */
	readonly trouble?: string | null;
};
export type Arrival = {
	readonly date: string;
	readonly stop: string;
	readonly rows: number;
	/** The source it came from. Left out for what is worked out here. */
	readonly source?: string | null;
};
export type TubesProps = Status & {
	readonly label: string;
	readonly sources: readonly Source[];
	readonly stops: readonly Stop[];
	/** `to` is made from `from`, a source or another stop. */
	readonly links: readonly Link[];
	readonly arrivals?: readonly Arrival[];
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
/** How many sources have a colour of their own. */
const COLOURS = 4;
/** How long a day stays while they play. */
const PACE = 500;
/** Smaller than this the names can't be read. */
const LEAST = 0.62;

const daysBetween = (first: string, last: string): readonly string[] => {
	const out: string[] = [];
	for (let at = Date.parse(first); at <= Date.parse(last); at += 86_400_000)
		out.push(new Date(at).toISOString().slice(0, 10));
	return out;
};

/** Where data comes from and where it goes: a coloured line for each source, a stop for each type of data. Under it, what arrived on which day. */
export function Tubes(props: TubesProps) {
	const { label, sources, stops, links, arrivals = [], onOpen } = props;
	const host = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	const [own, setOwn] = useState<{ readonly id: string | undefined }>();
	const [at, setAt] = useState<string>();
	const [playing, setPlaying] = useState(false);
	const marked = own ? own.id : props.selected;
	const last = useRef(props.selected);
	// What the page holds has changed since: that is what counts now.
	if (last.current !== props.selected) {
		last.current = props.selected;
		if (own) setOwn(undefined);
	}
	const known = JSON.stringify([sources, stops.map(({ id, label }) => [id, label]), links]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a map takes a moment to lay out, and is the same while its lines and names are
	const map = useMemo(() => mapper(sources, stops, links), [known]);
	const plan = useMemo(() => (width > 0 ? map(width) : undefined), [map, width]);
	const on = useMemo(
		() =>
			marked !== undefined && [...sources, ...stops].some(({ id }) => id === marked)
				? lit(marked, links)
				: undefined,
		[marked, sources, stops, links],
	);
	const colour = (source: string | undefined) => {
		if (source === undefined) return "met";
		const place = sources.findIndex(({ id }) => id === source);
		return place < COLOURS ? String(place + 1) : "rest";
	};
	const days = useMemo(() => {
		const all = arrivals.map(({ date }) => date).toSorted();
		return all.length > 0 ? daysBetween(all[0]!, all.at(-1)!) : [];
	}, [arrivals]);
	const busy = useMemo(() => new Set(arrivals.filter((a) => a.rows > 0).map((a) => a.date)), [arrivals]);
	const today = useMemo(() => (at === undefined ? undefined : arrivals.filter((a) => a.date === at)), [at, arrivals]);
	const cameTo = (stop: string) => (today ?? []).reduce((sum, a) => (a.stop === stop ? sum + a.rows : sum), 0);
	const cameFrom = (source: string) => (today ?? []).some((a) => a.source === source && a.rows > 0);
	const step = (by: 1 | -1) => {
		const from = at === undefined ? (by > 0 ? -1 : days.length) : days.indexOf(at);
		for (let i = from + by; i >= 0 && i < days.length; i += by) if (busy.has(days[i]!)) return days[i];
		return undefined;
	};
	const turn = (by: 1 | -1) => {
		setPlaying(false);
		setAt(step(by) ?? at);
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: one day after another, for as long as it plays
	useEffect(() => {
		if (!playing) return;
		const timer = setTimeout(
			() => {
				const next = step(1);
				if (next === undefined) setPlaying(false);
				else setAt(next);
			},
			at === undefined ? 0 : PACE,
		);
		return () => clearTimeout(timer);
	}, [playing, at]);
	const press = (id: string, stop: boolean) => {
		const off = marked === id;
		if (stop && onOpen) {
			// The page says then which one is open.
			setOwn(undefined);
			onOpen(id);
		} else setOwn({ id: off ? undefined : id });
	};
	const counts = ({ id, rows, trouble }: Stop) => {
		const said = today ? cameTo(id) : rows;
		return (
			<>
				{said !== null && said !== undefined && `${today && said > 0 ? "+" : ""}${number(said)}`}
				{trouble && (
					<strong>
						{said !== null && said !== undefined && " · "}
						{trouble}
					</strong>
				)}
			</>
		);
	};
	const listed = plan !== undefined && plan.scale < LEAST;
	const nameOf = new Map([...sources, ...stops].map((one) => [one.id, one.label]));
	const stopOf = new Map(stops.map((stop) => [stop.id, stop]));
	return (
		<State {...props} empty={stops.length === 0 ? (props.empty ?? "Nothing has come in.") : undefined}>
			<div ref={host} className={css.tubes} data-kit="tubes">
				{listed ? (
					<ol className={`${more.told} ${css.told}`} aria-label={label}>
						{stops.map((stop) => (
							<li key={stop.id}>
								<button
									type="button"
									className={more.thing}
									aria-pressed={marked === stop.id}
									data-off={(on && !on.ids.has(stop.id)) || undefined}
									onClick={() => press(stop.id, true)}
								>
									<span>{stop.label}</span>
									<small className={kit.quiet}>
										{counts(stop)}
										{` from ${links
											.filter((l) => l.to === stop.id)
											.map((l) => nameOf.get(l.from))
											.join(", ")}`}
									</small>
								</button>
							</li>
						))}
					</ol>
				) : (
					plan && (
						// biome-ignore lint/a11y/useSemanticElements: a drawing with buttons in it, not a set of fields
						<div
							role="group"
							aria-label={label}
							className={css.map}
							style={{ blockSize: `${plan.height * plan.scale}px` }}
						>
							<div
								style={{
									inlineSize: `${plan.width}px`,
									blockSize: `${plan.height}px`,
									transform: `scale(${plan.scale})`,
									transformOrigin: "0 0",
								}}
							>
								<svg width={plan.width} height={plan.height} aria-hidden="true">
									{plan.stretches
										.map((line) => ({
											...line,
											off: on
												? !line.to.some((to) => on.links.has(`${line.from}>${to}`))
												: today !== undefined && !line.to.some((to) => cameTo(to) > 0),
										}))
										// What is lit lies over what is not.
										.toSorted((a, b) => Number(b.off) - Number(a.off))
										.map((line) => (
											<path
												key={line.key}
												d={line.path}
												className={css.line}
												data-colour={colour(line.source)}
												data-off={line.off || undefined}
											/>
										))}
								</svg>
								{plan.pills.map(({ id, x, y }) => (
									<button
										key={id}
										type="button"
										className={css.pill}
										data-colour={colour(id)}
										data-off={(on ? !on.ids.has(id) : today && !cameFrom(id)) || undefined}
										aria-pressed={marked === id}
										title={nameOf.get(id)}
										style={{
											insetInlineStart: `${x - PILL / 2}px`,
											insetBlockStart: `${y - 13}px`,
											inlineSize: `${PILL}px`,
										}}
										onClick={() => press(id, false)}
									>
										<span className={kit.cut}>{nameOf.get(id)}</span>
									</button>
								))}
								{plan.stops.map(({ id, x, y, lines, width: wide, ways }) => {
									const stop = stopOf.get(id)!;
									const ring = 16 + (ways - 1) * APART;
									return (
										<button
											key={id}
											type="button"
											className={css.stop}
											data-trouble={stop.trouble ? true : undefined}
											data-off={(on ? !on.ids.has(id) : today && cameTo(id) === 0) || undefined}
											aria-pressed={marked === id}
											aria-label={[
												stop.label,
												stop.rows != null && `${number(stop.rows)} rows`,
												stop.trouble,
											]
												.filter(Boolean)
												.join(", ")}
											title={stop.label}
											style={{
												insetInlineStart: `${x - wide / 2}px`,
												insetBlockEnd: `${plan.height - y - ring / 2}px`,
												inlineSize: `${wide}px`,
											}}
											onClick={() => press(id, true)}
										>
											{lines.map((line) => (
												<b key={line}>{line}</b>
											))}
											<small>{counts(stop)}</small>
											<i style={{ blockSize: `${ring}px` }} />
										</button>
									);
								})}
							</div>
						</div>
					)
				)}
				{days.length > 0 && width > 0 && (
					<>
						<div className={more.legend}>
							<Button hierarchy="secondary" density="compact" aria-label="Day before" onClick={() => turn(-1)}>
								‹
							</Button>
							<Button
								hierarchy="secondary"
								density="compact"
								onClick={() => {
									if (!playing && step(1) === undefined) setAt(undefined);
									setPlaying(!playing);
								}}
							>
								{playing ? "Stop" : "Play days"}
							</Button>
							<Button hierarchy="secondary" density="compact" aria-label="Day after" onClick={() => turn(1)}>
								›
							</Button>
							<output>
								{at === undefined ? `All rows, ${day(days[0]!)} to ${day(days.at(-1)!)}` : `Rows of ${day(at)}`}
							</output>
							{at !== undefined && (
								<Button
									hierarchy="tertiary"
									density="compact"
									onClick={() => {
										setPlaying(false);
										setAt(undefined);
									}}
								>
									All days
								</Button>
							)}
						</div>
						<Strip
							sources={
								plan && !listed
									? plan.pills.toSorted((a, b) => a.y - b.y).map(({ id }) => id)
									: sources.map((s) => s.id)
							}
							{...{ nameOf, arrivals, days, at, width, colour }}
							off={(id) => on !== undefined && !on.ids.has(id)}
							onDay={(date) => {
								setPlaying(false);
								setAt(date);
							}}
						/>
					</>
				)}
			</div>
		</State>
	);
}

const ROW = 16;
function Strip(props: {
	readonly sources: readonly string[];
	readonly nameOf: ReadonlyMap<string, string>;
	readonly arrivals: readonly Arrival[];
	readonly days: readonly string[];
	readonly at: string | undefined;
	readonly width: number;
	readonly colour: (source: string) => string;
	readonly off: (source: string) => boolean;
	readonly onDay: (date: string) => void;
}) {
	const { sources, nameOf, arrivals, days, at, width, colour, off, onDay } = props;
	const [over, setOver] = useState<string>();
	const left = Math.min(PILL, width * 0.3);
	const each = (width - left - 8) / days.length;
	const x = (date: string) => left + 8 + days.indexOf(date) * each;
	const tall = sources.length * ROW;
	const rows = useMemo(
		() =>
			new Map(
				[...Map.groupBy(arrivals, (a) => a.source ?? "")].map(([source, some]) => {
					const by = new Map<string, number>();
					for (const { date, rows } of some) by.set(date, (by.get(date) ?? 0) + rows);
					return [source, { by, most: Math.max(1, ...by.values()) }] as const;
				}),
			),
		[arrivals],
	);
	const dayAt = (event: MouseEvent<Element>) => {
		const box = event.currentTarget.getBoundingClientRect();
		return days[
			Math.max(0, Math.min(days.length - 1, Math.floor(((event.clientX - box.left) / box.width) * days.length)))
		]!;
	};
	const fits = Math.floor(left / 6.4);
	const ticks = dates(Date.parse(days[0]!), Date.parse(days.at(-1)!), Math.max(2, Math.round((width - left) / 120)));
	return (
		<svg className={css.strip} width={width} height={tall + 20} aria-label="Arrivals by day" role="img">
			{sources.map((id, i) => {
				const { by, most } = rows.get(id) ?? { by: new Map<string, number>(), most: 1 };
				const name = nameOf.get(id)!;
				return (
					<g key={id} data-off={off(id) || undefined}>
						<text x={left} y={i * ROW + 12} textAnchor="end" className={kit.axis}>
							{name.length > fits ? `${name.slice(0, fits - 1)}…` : name}
						</text>
						<rect x={left + 8} y={i * ROW + 1} width={width - left - 8} height={ROW - 3} className={css.track} />
						{[...by].map(
							([date, n]) =>
								n > 0 && (
									<rect
										key={date}
										x={x(date)}
										y={i * ROW + 1}
										width={Math.max(1.5, each - (each > 5 ? 1 : 0))}
										height={ROW - 3}
										className={css.mark}
										data-colour={colour(id)}
										opacity={0.35 + (0.65 * Math.log(1 + n)) / Math.log(1 + most)}
									/>
								),
						)}
					</g>
				);
			})}
			{ticks.map(([date, name]) => (
				<text key={date} x={Math.min(width - 9 * 6.4, x(date))} y={tall + 14} className={kit.axis}>
					{name}
				</text>
			))}
			{(over ?? at) !== undefined && (
				<rect
					x={x((over ?? at)!) - 1}
					y={0}
					width={Math.max(3, each + 1)}
					height={tall}
					className={css.day}
					data-over={(over !== undefined && over !== at) || undefined}
				/>
			)}
			{/* biome-ignore lint/a11y/noStaticElementInteractions: a short way to a day. The buttons above it go to each one */}
			<rect
				x={left + 8}
				y={0}
				width={width - left - 8}
				height={tall}
				className={css.press}
				onPointerMove={(event) => setOver(dayAt(event))}
				onPointerLeave={() => setOver(undefined)}
				onClick={(event) => onDay(dayAt(event))}
			>
				<title>{over && day(over)}</title>
			</rect>
		</svg>
	);
}
