// An answer on the page, drawn by its shape: one row as figures, many as a chart and a table, a page as its tiles, text as text. An arc in
// it opens. No key has a view of its own.
import { Button, SegmentedControl, Table } from "@earendil-works/elanor-react";
import { ErrorLine, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import css from "./board.module.css";
import type { Shown } from "./contract.ts";
import type { Doing } from "./doing.tsx";
import { isPage, titleOf } from "./kit/fit.ts";
import { messages } from "./messages.ts";
import { type Fetch, PageView, type Start } from "./page.tsx";
import { forAxis, isRow, type Next, number, type Row, roundTop, type Shape, shapeOf, tick } from "./shape.ts";

/** Asks `arc` for `key`; `name` is what the reader pressed, `start` what a page that opens holds from the first. */
export type Go = (arc: string, key: string, name?: string, start?: Start) => void;

type Look = {
	readonly go: Go;
	readonly fetch: Fetch;
	/** Shows a receipt the reader already has. */
	readonly open: (shown: Shown, name: string) => void;
	/** The measure charts show where they have it: picked once, kept while drilling down. */
	readonly metric: string | undefined;
	readonly pickMetric: (metric: string) => void;
	/** A page's keys, sources and pin: for who works on it, not for who reads it. */
	readonly dev: boolean;
	readonly doing: Doing | undefined;
	readonly beat: number;
	readonly kept?: ((now: Start) => void) | undefined;
};

export function Answer(props: {
	shown: Shown;
	name?: string;
	look: Look;
	folded?: boolean;
	start?: Start | undefined;
	children?: ReactNode;
}) {
	const { shown, name, look, folded, start, children } = props;
	const { t } = useMessages(messages);
	const me = useMe();
	const page = isPage(shown.value) ? shown.value : undefined;
	const keys = page && !look.dev ? [] : (shown.next[shown.arc] ?? []);
	const who =
		me?.kind === "person" && shown.askedBy === `person.${me.person}`
			? t("you")
			: shown.askedBy?.startsWith("agent.")
				? t("agent")
				: t("someone");
	return (
		<section className={css.card} data-arc-answer={shown.receipt}>
			<div>
				<h2 className={css.title}>
					{page ? titleOf(page, start?.held ?? {}, start?.called ?? {}) : (name ?? shown.arc)}
				</h2>
				<p className={css.quiet}>{page ? String(page.note ?? "") : shown.line}</p>
			</div>
			{keys.length > 1 && !folded && (
				<div className={css.keys}>
					{keys.map((key) => (
						<Button
							key={key}
							hierarchy={key === shown.key ? "secondary" : "tertiary"}
							aria-pressed={key === shown.key}
							data-arc-key={key}
							onClick={() => look.go(shown.arc, key, name)}
						>
							{key}
						</Button>
					))}
				</div>
			)}
			<Value value={shown.value} next={shown.next} look={look} folded={folded === true} start={start} />
			<ErrorLine text={shown.error ?? undefined} />
			<div className={css.foot}>
				<p className={css.quiet} title={shown.receipt}>
					{[who, new Date(shown.at).toLocaleString(), shown.variant && t("ownQuery")].filter(Boolean).join(" · ")}
				</p>
				<div className={css.keys}>{children}</div>
			</div>
		</section>
	);
}

function Value(props: { value: unknown; next: Next; look: Look; folded: boolean; start: Start | undefined }) {
	const { value, next, look, folded, start } = props;
	const { t } = useMessages(messages);
	if (value === null || value === "" || (Array.isArray(value) && value.length === 0))
		return <p className={css.quiet}>{t("empty")}</p>;
	if (isPage(value)) return <PageView page={value} start={start} {...look} />;
	if (!Array.isArray(value) && !isRow(value)) return <Text value={value} next={next} go={look.go} />;
	const list = Array.isArray(value) ? value : [value];
	if (!list.every(isRow))
		return (
			<div className={css.keys}>
				{list.map((item, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: an answer never changes
					<Text key={index} value={item} next={next} go={look.go} />
				))}
			</div>
		);
	const shape = shapeOf(list, next);
	if (list.length === 1) return <Figures row={list[0]!} shape={shape} next={next} go={look.go} />;
	const charted = list.length > 2 && shape.metrics.length > 0 && shape.label !== undefined;
	const table = <Rows shape={shape} next={next} go={look.go} />;
	return (
		<>
			{charted && <Chart shape={shape} next={next} look={look} />}
			{charted && folded ? (
				<details>
					<summary>{t("table")}</summary>
					{table}
				</details>
			) : (
				table
			)}
		</>
	);
}

function Figures({ row, shape, next, go }: { row: Row; shape: Shape; next: Next; go: Go }) {
	return (
		<div className={css.tiles}>
			{shape.columns.map((column) => {
				const value = row[column];
				const long = typeof value === "string" && value.length > 6;
				return (
					<div key={column} className={css.tile}>
						<span className={css.quiet}>{column}</span>
						<strong className={long ? css.words : undefined}>
							<Text value={value} next={next} go={go} />
						</strong>
					</div>
				);
			})}
		</div>
	);
}

/** What a row is called once opened: its name, or its arc. */
const nameOf = (row: Row, arc: string) => (typeof row.name === "string" ? row.name : arc);

function Chart({ shape, next, look }: { shape: Shape; next: Next; look: Look }) {
	const metric = shape.metrics.find((m) => m === look.metric) ?? shape.metrics[0]!;
	const rows = forAxis(shape);
	const values = rows.map((row) => Number(row[metric] ?? 0));
	const top = roundTop(Math.max(...values));
	const peak = values.indexOf(Math.max(...values));
	const every = Math.ceil(rows.length / 12);
	const label = shape.label!;
	return (
		<div>
			{shape.metrics.length === 1 ? (
				<p className={css.quiet}>{metric}</p>
			) : (
				<SegmentedControl.Root value={[metric]} onValueChange={([picked]) => picked && look.pickMetric(picked)}>
					{shape.metrics.map((m) => (
						<SegmentedControl.Item key={m} value={m} data-arc-metric={m}>
							{m}
						</SegmentedControl.Item>
					))}
				</SegmentedControl.Root>
			)}
			<div className={css.chart} data-arc-chart={metric}>
				<div className={css.plot}>
					{[1, 0.5].map((at) => (
						<div key={at} className={css.grid} style={{ insetBlockStart: `${(1 - at) * 100}%` }}>
							<span>{number(top * at)}</span>
						</div>
					))}
					{rows.map((row, index) => {
						const height = `${(Math.max(0, values[index]!) / top) * 100}%`;
						const arc = shape.arc === undefined ? undefined : String(row[shape.arc]);
						const key = arc === undefined ? undefined : next[arc]?.[0];
						const said = `${nameOf(row, tick(row[label]))} · ${metric} ${number(values[index]!)}`;
						const third = Math.floor((index * 3) / rows.length);
						const side = third === 0 ? css.start : third === 2 ? css.end : "";
						const inside = (
							<>
								<span className={css.bar} style={{ blockSize: height }} />
								{index === peak && (
									<span className={css.peak} style={{ insetBlockEnd: `calc(${height} + 2px)` }}>
										{number(values[index]!)}
									</span>
								)}
								<span className={`${css.tip} ${side}`}>{said}</span>
								{index % every === 0 && <span className={css.tick}>{tick(row[label])}</span>}
							</>
						);
						return arc !== undefined && key !== undefined ? (
							<button
								key={arc}
								type="button"
								className={css.band}
								aria-label={said}
								data-arc-bar={arc}
								onClick={() => look.go(arc, key, nameOf(row, arc))}
							>
								{inside}
							</button>
						) : (
							// biome-ignore lint/suspicious/noArrayIndexKey: an answer's rows never change
							<div key={index} className={css.band}>
								{inside}
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}

function Rows({ shape, next, go }: { shape: Shape; next: Next; go: Go }) {
	const right = (column: string) => (shape.metrics.includes(column) ? css.number : undefined);
	return (
		<Table.Container>
			<Table.Root>
				<Table.Head>
					<Table.Row>
						{shape.columns.map((column) => (
							<Table.HeaderCell key={column} className={right(column)}>
								{column}
							</Table.HeaderCell>
						))}
					</Table.Row>
				</Table.Head>
				<Table.Body>
					{shape.rows.map((row, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: an answer's rows never change
						<Table.Row key={index}>
							{shape.columns.map((column) => (
								<Table.Cell key={column} className={right(column)}>
									<Text
										value={row[column]}
										next={next}
										go={(arc, key) => go(arc, key, column === shape.arc ? nameOf(row, arc) : arc)}
									/>
								</Table.Cell>
							))}
						</Table.Row>
					))}
				</Table.Body>
			</Table.Root>
		</Table.Container>
	);
}

function Text({ value, next, go }: { value: unknown; next: Next; go: Go }) {
	if (value === null || value === undefined) return null;
	const key = typeof value === "string" ? next[value]?.[0] : undefined;
	if (typeof value === "string" && key !== undefined)
		return (
			<Button hierarchy="tertiary" data-arc={value} onClick={() => go(value, key, value)}>
				{value}
			</Button>
		);
	if (typeof value === "string") return <span className={css.text}>{value}</span>;
	return <>{typeof value === "object" ? JSON.stringify(value) : String(value)}</>;
}
