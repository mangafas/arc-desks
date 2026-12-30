// Lines, bars and dots as SVG in Roam's tokens. One accent; a second colour at most; everything else is grey and named.
import { Button, Table } from "@earendil-works/elanor-react";
import { type CSSProperties, type PointerEvent, useRef, useState } from "react";
import { Fit } from "./fit.tsx";
import { dates, day, number, show, stretches, tick, ticks } from "./format.ts";
import css from "./kit.module.css";
import looks from "./more.module.css";
import { State } from "./state.tsx";
import { type Tip, TipBox } from "./tip.tsx";
import type { Format, Json, Open, Row, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

export type Axis = Format & {
	readonly id: string;
	readonly label: string;
	/** `number` if left out. */
	readonly scale?: "number" | "date" | "category";
	/** The axis starts at zero. Bars always do. */
	readonly zero?: boolean;
};
export type Reference = { readonly axis: "x" | "y"; readonly at: number | string; readonly label: string };
export type ChartProps = Status & {
	readonly label: string;
	readonly mark: "line" | "bar" | "scatter";
	readonly rows: readonly Row[];
	readonly x: Axis;
	readonly y: Axis;
	/** The column that splits rows into lines, or each bar into up to three side by side. */
	readonly series?: string;
	/** Up to two of its values in colour, the first two if left out. The rest are grey. Without `series`, the bars in colour. */
	readonly highlight?: readonly string[];
	/** The column a dot's area follows, and what it is called. */
	readonly size?: Axis;
	/** The column that names a dot, written beside it. For a few dots. */
	readonly names?: string;
	/** Bars lie across, each named on its left. */
	readonly across?: boolean;
	readonly sort?: "up" | "down";
	readonly references?: readonly Reference[];
	/** Columns the tooltip also says. */
	readonly also?: readonly Axis[];
	/** The column holding the id a mark opens; a row's own `id` if left out. */
	readonly opens?: string;
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};

type Scale = {
	readonly at: (value: Json | undefined) => number;
	readonly marks: readonly (readonly [number, string])[];
	readonly band: number;
};

const FONT = 7; // about a character's width in the axis type
const texts = (rows: readonly Row[], axis: Axis) => [...new Set(rows.map((row) => String(row[axis.id])))];
const amount = (value: Json | undefined, axis: Axis) =>
	axis.scale === "date" ? Date.parse(String(value)) : Number(value ?? Number.NaN);
const say = (value: Json | undefined, axis: Axis) =>
	axis.scale === "date"
		? day(String(value))
		: show(value, axis) + (axis.unit && typeof value === "number" ? ` ${axis.unit}` : "");

function scale(rows: readonly Row[], axis: Axis, from: number, to: number, more: readonly number[]): Scale {
	if (axis.scale === "category") {
		const names = texts(rows, axis);
		const band = (to - from) / Math.max(1, names.length);
		const at = (value: Json | undefined) => from + (names.indexOf(String(value)) + 0.5) * band;
		return { at, band: Math.abs(band), marks: names.map((name) => [at(name), name] as const) };
	}
	const values = [...rows.map((row) => amount(row[axis.id], axis)), ...more, ...(axis.zero ? [0] : [])].filter(
		Number.isFinite,
	);
	const low = Math.min(...values);
	const high = Math.max(...values);
	const count = Math.max(2, Math.min(6, Math.round(Math.abs(to - from) / 70)));
	if (axis.scale === "date") {
		const at = (value: Json | undefined) => from + ((amount(value, axis) - low) / (high - low || 1)) * (to - from);
		return { at, band: 0, marks: dates(low, high, count).map(([date, name]) => [at(date), name] as const) };
	}
	const steps = ticks(low, high, count);
	const first = steps[0]!;
	const last = steps.at(-1)!;
	const at = (value: Json | undefined) => from + ((amount(value, axis) - first) / (last - first)) * (to - from);
	const step = steps[1]! - first;
	return { at, band: 0, marks: steps.map((value) => [at(value), tick(value, step)] as const) };
}

/** Labels at line ends, moved apart when they would touch. */
function apart(ends: { y: number; name: string }[], gap: number, floor: number) {
	const sorted = ends.toSorted((a, b) => a.y - b.y);
	for (let i = 1; i < sorted.length; i++) sorted[i]!.y = Math.max(sorted[i]!.y, sorted[i - 1]!.y + gap);
	const over = Math.max(0, (sorted.at(-1)?.y ?? 0) - floor);
	return sorted.map((end) => ({ ...end, y: end.y - over }));
}

const known = (row: Row, axis: Axis) => row[axis.id] !== null && row[axis.id] !== undefined;

export function Chart(props: ChartProps) {
	const { label, rows, x, y, onOpen } = props;
	const [table, setTable] = useState(false);
	const placed = rows.filter((row) => known(row, x));
	const usable = placed.filter((row) => known(row, y));
	const empty = usable.length === 0 ? (props.empty ?? "Nothing to draw.") : undefined;
	return (
		<figure className={css.figure} aria-label={label} data-kit="chart">
			<State {...props} empty={empty}>
				<Button
					hierarchy="tertiary"
					density="compact"
					className={css.swap}
					aria-pressed={table}
					onClick={() => setTable(!table)}
				>
					{table ? "Chart" : "Table"}
				</Button>
				{table ? (
					<AsTable {...props} rows={placed} />
				) : (
					<Drawing {...props} rows={usable} placed={placed} onOpen={onOpen} />
				)}
			</State>
		</figure>
	);
}

function AsTable({ rows, x, y, series, size, also = [] }: ChartProps) {
	const columns: readonly Axis[] = [
		...(series ? [{ id: series, label: "Series" }] : []),
		x,
		y,
		...(size ? [size] : []),
		...also,
	];
	return (
		<div className={css.asTable}>
			<Fit>
				<Table.Container>
					<Table.Root>
						<Table.Head>
							<Table.Row>
								{columns.map((c) => (
									<Table.HeaderCell key={c.id} align={c.kind === "number" ? "end" : "start"}>
										{c.unit ? `${c.label} · ${c.unit}` : c.label}
									</Table.HeaderCell>
								))}
							</Table.Row>
						</Table.Head>
						<Table.Body>
							{rows.map((row, i) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: rows of one answer, never reordered here
								<Table.Row key={i}>
									{columns.map((c) => (
										<Table.Cell key={c.id} align={c.kind === "number" ? "end" : "start"}>
											{c.scale === "date" ? day(String(row[c.id])) : show(row[c.id], c)}
										</Table.Cell>
									))}
								</Table.Row>
							))}
						</Table.Body>
					</Table.Root>
				</Table.Container>
			</Fit>
		</div>
	);
}

/** `placed` has the rows without a value too: a line stops there. */
function Drawing(props: ChartProps & { readonly placed: readonly Row[] }) {
	const {
		mark,
		x,
		y,
		series,
		size,
		across = false,
		references = [],
		also = [],
		opens = "id",
		selected,
		onOpen,
	} = props;
	const host = useRef<HTMLDivElement>(null);
	const { width, height } = useSize(host);
	const [tip, setTip] = useState<Tip>();
	const names = series ? texts(props.rows, { id: series, label: "" }) : [];
	const chosenNames = props.highlight?.filter((name) => names.includes(name)) ?? [];
	const loud = (chosenNames.length > 0 ? chosenNames : names).slice(0, 2);
	const grouped = mark === "bar" && names.length > 0;
	const way = props.sort === "up" ? 1 : -1;
	// Bars side by side go in the order of the first in colour.
	const leads = new Map(
		props.rows.filter((row) => grouped && String(row[series!]) === loud[0]).map((row) => [row[x.id], row]),
	);
	const amountOf = (row: Row) => Number((grouped ? leads.get(row[x.id]) : row)?.[y.id] ?? Number.NEGATIVE_INFINITY);
	const rows = props.sort
		? props.rows.toSorted((a, b) => (amountOf(a) === amountOf(b) ? 0 : (amountOf(a) - amountOf(b)) * way))
		: props.rows;
	// On the page, bars that lie across have their names on the left and their values along the foot.
	const [foot, side] = across ? [y, x] : [x, y];
	const bar = mark === "bar";
	const longest = (axis: Axis) => Math.max(...texts(rows, axis).map((name) => name.length)) * FONT + 14;
	// Names too long for a place on the left stand above their bars.
	const above = bar && across && longest(side) > width * 0.36;
	const left = above ? 22 : side.scale === "category" ? longest(side) : 52;
	const beside = Math.max(1, grouped ? names.length : 1);
	const need = bar && across ? texts(rows, x).length * ((above ? 18 : 0) + (grouped ? beside * 13 + 10 : 24)) + 68 : 0;
	const right = mark === "line" && series ? Math.max(...names.map((n) => n.length)) * 7 + 18 : bar && across ? 58 : 14;
	const box = {
		left,
		right: Math.max(left + 40, width - right),
		top: 26,
		bottom: Math.max(60, height - (foot.scale === "date" ? 24 : 42)),
	};
	/** A reference names the axis by what it holds, as the options do. On bars that lie across, y runs along the foot. */
	const upright = (r: Reference) => (r.axis === "x") !== across;
	const more = (along: boolean) =>
		references.filter((r) => upright(r) === along).map((r) => amount(r.at, along ? foot : side));
	const sx = scale(rows, bar && across ? { ...foot, zero: true } : foot, box.left, box.right, more(true));
	const sy = scale(
		rows,
		bar && !across ? { ...side, zero: true } : side,
		side.scale === "category" ? box.top : box.bottom,
		side.scale === "category" ? box.bottom : box.top,
		more(false),
	);
	const idOf = (row: Row) => String(row[opens] ?? "");
	// Bars side by side are one name’s, so they are picked together.
	const picked = grouped && selected ? rows.find((row) => idOf(row) === selected)?.[x.id] : undefined;
	const tell = (row: Row, px: number, py: number) => {
		const said = [x, y, ...(size ? [size] : []), ...also].filter((axis) => axis !== x || x.scale !== "category");
		const title = x.scale === "category" ? String(row[x.id]) : also[0] ? String(row[also[0].id]) : props.label;
		const rest = x.scale === "category" ? said : said.filter((axis) => axis !== also[0]);
		const says = rest.map((axis) => [axis.label, say(row[axis.id], axis)] as const);
		setTip({ x: px, y: py, title, says: grouped ? [["", String(row[series!])], ...says] : says });
	};
	const act = (row: Row, px: number, py: number) => ({
		onPointerEnter: () => tell(row, px, py),
		onPointerLeave: () => setTip(undefined),
		onFocus: () => tell(row, px, py),
		onBlur: () => setTip(undefined),
		"aria-label": `${x.scale === "category" ? row[x.id] : say(row[x.id], x)}, ${grouped ? `${row[series!]}, ` : ""}${y.label} ${say(row[y.id], y)}`,
		...(onOpen && {
			role: "button",
			tabIndex: 0,
			onClick: () => onOpen(idOf(row)),
			onKeyDown: (event: { key: string; preventDefault(): void }) => {
				if (event.key !== "Enter" && event.key !== " ") return;
				event.preventDefault();
				onOpen(idOf(row));
			},
		}),
	});

	/** Every line's value at the day nearest the pointer. */
	const cross = (event: PointerEvent) => {
		const px = event.clientX - host.current!.getBoundingClientRect().left;
		const near = rows.reduce((best, row) =>
			Math.abs(sx.at(row[x.id]) - px) < Math.abs(sx.at(best[x.id]) - px) ? row : best,
		);
		const same = rows.filter((row) => row[x.id] === near[x.id]).toSorted((a, b) => Number(b[y.id]) - Number(a[y.id]));
		const says = same
			.slice(0, 8)
			.map((row) => [series ? String(row[series]) : y.label, say(row[y.id], y)] as [string, string]);
		setTip({
			x: sx.at(near[x.id]),
			y: box.top + 16,
			title: x.scale === "date" ? say(near[x.id], x) : `${x.label} ${say(near[x.id], x)}`,
			says,
		});
	};

	const tone = (name: string) => [css.one, css.two][loud.indexOf(name)] ?? css.rest;
	const lines = names.length > 0 ? names : [""];
	const lineRows = (name: string) => (series ? rows.filter((row) => String(row[series]) === name) : rows);
	const ends = apart(
		names.map((name) => ({ name, y: sy.at(lineRows(name).at(-1)?.[y.id]) })),
		14,
		box.bottom,
	);
	const most = size ? Math.max(...rows.map((row) => Number(row[size.id] ?? 0))) : 0;
	const radius = (row: Row) => (size && most > 0 ? Math.max(4, Math.sqrt(Number(row[size.id] ?? 0) / most) * 16) : 5);
	const axisName = (axis: Axis) => (axis.unit ? `${axis.label} · ${axis.unit}` : axis.label);
	const room = (box.right - box.left) / Math.max(1, sx.marks.length);
	const every =
		foot.scale === "category"
			? Math.ceil((Math.max(...sx.marks.map(([, name]) => name.length)) * FONT + 8) / room)
			: 1;
	const drawn = width > 0 && height > 0;
	return (
		<>
			{grouped && (
				<div className={looks.legend}>
					{names.map((name) => (
						<span key={name}>
							<i className={tone(name)} />
							{name}
						</span>
					))}
				</div>
			)}
			<div ref={host} className={css.drawing} style={{ "--need": `${need}px` } as CSSProperties}>
				{drawn && (
					// biome-ignore lint/a11y/noSvgWithoutTitle: named by its label; each mark inside has its own name
					<svg width={width} height={height} aria-label={props.label}>
						{side.scale !== "category" && (
							<text x={0} y={12} className={css.axisName}>
								{axisName(side)}
								{size && `. Area: ${size.label}, at most ${number(most)}`}
							</text>
						)}
						{side.scale !== "category" &&
							sy.marks.map(([at, name]) => (
								<g key={name}>
									<line x1={box.left} x2={box.right} y1={at} y2={at} className={css.rule} />
									<text x={box.left - 8} y={at + 4} textAnchor="end" className={css.axis}>
										{name}
									</text>
								</g>
							))}
						{sx.marks.map(([at, name], i) => (
							<g key={name}>
								{side.scale === "category" && (
									<line x1={at} x2={at} y1={box.top} y2={box.bottom} className={css.rule} />
								)}
								{i % every === 0 && (
									<text x={at} y={box.bottom + 16} textAnchor="middle" className={css.axis}>
										{name}
									</text>
								)}
							</g>
						))}
						{foot.scale !== "date" && foot.label && (
							<text x={(box.left + box.right) / 2} y={height - 6} textAnchor="middle" className={css.axisName}>
								{axisName(foot)}
							</text>
						)}
						{bar &&
							rows.map((row) => {
								const id = idOf(row);
								const value = Number(row[y.id]);
								const band0 = (across ? sy : sx).band - (above ? 18 : 0);
								const place = grouped ? names.indexOf(String(row[series!])) : 0;
								const thick = Math.min(
									22,
									Math.max(3, (band0 - (grouped ? 8 : 4)) / beside - (grouped ? 1 : 0)),
								);
								const aside = (place - (beside - 1) / 2) * (thick + 1);
								const [zero, tip] = across ? [sx.at(0), sx.at(value)] : [sy.at(0), sy.at(value)];
								const centre = across ? sy.at(row[x.id]) + (above ? 9 : 0) : sx.at(row[x.id]);
								const middle = centre + aside;
								const far = Math.abs(tip - zero);
								const way = Math.sign(tip - zero) || (across ? 1 : -1);
								const r = Math.min(3, far, thick / 2);
								// Round where the value ends, square where it starts.
								const d = across
									? `M${zero},${middle - thick / 2}H${tip - way * r}q${way * r},0 ${way * r},${r}V${middle + thick / 2 - r}q0,${r} ${-way * r},${r}H${zero}Z`
									: `M${middle - thick / 2},${zero}V${tip - way * r}q0,${way * r} ${r},${way * r}H${middle + thick / 2 - r}q${r},0 ${r},${-way * r}V${zero}Z`;
								const reach = (across ? sy.band : sx.band) / beside;
								const from = (across ? sy.at(row[x.id]) : sx.at(row[x.id])) + (place - beside / 2) * reach;
								const band = across
									? { x: box.left, y: from, width: box.right - box.left, height: reach }
									: { x: from, y: box.top, width: reach, height: box.bottom - box.top };
								const chosen = !selected || (grouped ? picked === row[x.id] : selected === id);
								const roomy = across ? thick >= 9 : reach >= (grouped ? 34 : 44);
								const own = grouped
									? tone(String(row[series!]))
									: props.highlight && !props.highlight.includes(String(row[x.id]))
										? css.rest
										: css.one;
								return (
									<g
										key={`${id}:${row[x.id]}:${place}`}
										className={`${onOpen ? css.press : css.mark} ${grouped && !chosen ? css.faint : ""}`}
										{...act(
											row,
											across ? Math.max(zero, tip) : middle,
											across ? middle : Math.min(zero, tip),
										)}
									>
										<rect {...band} className={css.hit} />
										<path
											d={d}
											className={`${grouped ? own : chosen ? (selected ? css.one : own) : css.rest} ${value < 0 ? css.hollow : ""}`}
										/>
										{roomy && (
											<text
												x={across ? (way > 0 ? tip + 6 : Math.max(tip, zero) + 6) : middle}
												y={across ? middle + 4 : way < 0 ? tip - 6 : tip + 14}
												textAnchor={across ? "start" : "middle"}
												className={css.value}
											>
												{Math.abs(value) < 10_000 ? show(value, y) : tick(value, 1)}
											</text>
										)}
									</g>
								);
							})}
						{bar && (
							<line
								className={css.zero}
								{...(across
									? { x1: sx.at(0), x2: sx.at(0), y1: box.top, y2: box.bottom }
									: { x1: box.left, x2: box.right, y1: sy.at(0), y2: sy.at(0) })}
							/>
						)}
						{side.scale === "category" &&
							sy.marks.map(([at, name]) => {
								const fits = Math.floor((above ? width - 4 : box.left - 8) / FONT);
								const [tx, ty] = above ? [2, at - sy.band / 2 + 13] : [box.left - 8, at + 4];
								return (
									<text
										key={name}
										x={tx}
										y={ty}
										textAnchor={above ? "start" : "end"}
										className={`${css.axis} ${above ? css.halo : ""}`}
									>
										<title>{name}</title>
										{name.length > fits ? `${name.slice(0, fits - 1)}…` : name}
									</text>
								);
							})}
						{references.map((r) => {
							const stands = upright(r);
							const at = stands ? sx.at(r.at) : sy.at(r.at);
							return (
								<g key={r.label}>
									<line
										className={css.reference}
										{...(stands
											? { x1: at, x2: at, y1: box.top, y2: box.bottom }
											: { x1: box.left, x2: box.right, y1: at, y2: at })}
									/>
									<text
										x={stands ? at : box.left + 4}
										y={stands ? box.top - 6 : at - 5}
										textAnchor={stands ? "middle" : "start"}
										className={css.axisName}
									>
										{r.label}
									</text>
								</g>
							);
						})}
						{mark === "line" && (
							<>
								{/* Grey first, so what is in colour lies on top. */}
								{lines
									.toSorted((a, b) => loud.indexOf(a) - loud.indexOf(b))
									.map((name) => {
										const own = props.placed.filter((row) => !series || String(row[series]) === name);
										const hue = series ? tone(name) : css.one;
										return stretches(own, (row) => known(row, y)).map((some, i, all) => {
											const key = `${name} ${i}`;
											const points = some.map(
												(row) => `${sx.at(row[x.id]).toFixed(1)},${sy.at(row[y.id]).toFixed(1)}`,
											);
											if (some.length > 1)
												return (
													<polyline key={key} points={points.join(" ")} className={`${css.line} ${hue}`} />
												);
											// One point makes no line, but it is there.
											const [cx, cy] = points[0]!.split(",");
											return (
												<circle
													key={key}
													cx={cx}
													cy={cy}
													r={all.length === 1 ? 4 : 2.5}
													className={`${css.dot} ${hue}`}
												/>
											);
										});
									})}
								{ends.map(({ name, y: at }) => {
									const last = lineRows(name).at(-1);
									const [px, py] = [sx.at(last?.[x.id]), sy.at(last?.[y.id])];
									// A line that ends early has its name where it ends.
									const early = px < box.right - 12;
									return (
										<g key={name}>
											<circle cx={px} cy={py} r={4} className={`${css.dot} ${tone(name)}`} />
											<text x={px + 9} y={early ? py + 4 : at + 4} className={`${css.value} ${css.halo}`}>
												{name}
											</text>
										</g>
									);
								})}
								{tip && <line x1={tip.x} x2={tip.x} y1={box.top} y2={box.bottom} className={css.zero} />}
								<rect
									x={box.left}
									y={box.top}
									width={box.right - box.left}
									height={box.bottom - box.top}
									className={css.hit}
									onPointerMove={cross}
									onPointerDown={cross}
									onPointerLeave={() => setTip(undefined)}
								/>
							</>
						)}
						{mark === "scatter" &&
							rows
								.toSorted((a, b) => radius(b) - radius(a))
								.map((row, i) => {
									const [px, py] = [sx.at(row[x.id]), sy.at(row[y.id])];
									const chosen = selected !== undefined && selected === idOf(row);
									return (
										<g
											key={`${row.id ?? i}`}
											className={onOpen ? css.press : css.mark}
											{...act(row, px, py - radius(row))}
										>
											<circle cx={px} cy={py} r={Math.max(12, radius(row))} className={css.hit} />
											{props.names && (
												<text
													x={px}
													y={py < 40 ? py + radius(row) + 14 : py - radius(row) - 6}
													textAnchor={
														px > box.right - 30 ? "end" : px < box.left + 30 ? "start" : "middle"
													}
													className={css.value}
												>
													{String(row[props.names])}
												</text>
											)}
											<circle
												cx={px}
												cy={py}
												r={radius(row)}
												className={`${css.dot} ${css.bubble} ${selected && !chosen ? css.rest : css.one}`}
											/>
										</g>
									);
								})}
					</svg>
				)}
				<TipBox tip={tip} width={width} />
			</div>
		</>
	);
}
