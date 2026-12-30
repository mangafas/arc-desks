import { Button, Dropdown, Search } from "@earendil-works/elanor-react";
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { number, show } from "./format.ts";
import { Options, Pick } from "./grid.tsx";
import { Help } from "./help.tsx";
import kit from "./kit.module.css";
import { type Mark, MarkKey, Square } from "./marks.tsx";
import { State } from "./state.tsx";
import {
	type Answered,
	BATCH,
	bound,
	conditions,
	csv,
	firstOf,
	PAGE,
	type Query,
	ranged,
	relations,
	sqlOf,
	type Table,
	type TableColumn,
	type Typed,
	type Where,
	wrongRows,
} from "./table-rows.ts";
import css from "./tables.module.css";
import type { Json, Row, Status } from "./types.ts";
import { useSize } from "./use-size.ts";
import { heading, widths } from "./widths.ts";

export type TablesProps = Status & {
	readonly label: string;
	readonly tables: readonly Table[];
	/** What the squares beside the tables mean, in the order of their colours. */
	readonly marks?: readonly Mark[];
	/** Rows of a table, a page at a time. */
	readonly load: (query: Query) => Promise<Answered>;
	/** The table the page holds. */
	readonly open?: string | undefined;
	readonly onTable?: ((table: Table) => void) | undefined;
};

/** One table as the reader has it. */
type View = {
	readonly table: string;
	readonly typed: Readonly<Record<string, Typed>>;
	/** Conditions that came with a press on a link. */
	readonly given: readonly Where[];
	readonly group?: string | undefined;
	/** The group whose rows are shown. */
	readonly within?: { readonly value: Json } | undefined;
	readonly sort?: Query["sort"] | undefined;
	readonly columns?: readonly string[] | undefined;
	readonly page: number;
	/** The page inside of the open group. */
	readonly inner: number;
	readonly row?: Row | undefined;
};
const viewOf = (table: Table, given: readonly Where[] = []): View => ({
	table: table.id,
	typed: {},
	given,
	sort: table.sort,
	page: 0,
	inner: 0,
});
/** How long after the last letter a filter counts. */
const STILL = 350;
const [PHONE, SIDES] = [760, 40];
/** The boxes over a column need this much. */
const LEAST = { text: 92, number: 122, date: 170, time: 170, tag: 92 };

/** The answer to a question, and the last one while the next is on its way. */
function useAnswer(query: Query | undefined, load: TablesProps["load"], table: Table | undefined) {
	const asked = query && JSON.stringify(query);
	const [got, setGot] = useState<{ readonly asked: string; readonly value?: Answered; readonly error?: string }>();
	const [again, setAgain] = useState(0);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `load` is a new function per render; what is asked is what counts
	useEffect(() => {
		if (!asked || !query || !table) return;
		let live = true;
		const say = (more: { readonly value?: Answered; readonly error?: string }) => live && setGot({ asked, ...more });
		load(query).then(
			(value) => {
				const error = wrongRows(table, query, value);
				say(error ? { error } : { value });
			},
			(problem: unknown) => say({ error: problem instanceof Error ? problem.message : String(problem) }),
		);
		return () => {
			live = false;
		};
	}, [asked, again]);
	const here = got !== undefined && asked !== undefined && got.asked === asked;
	const same = got !== undefined && query !== undefined && (JSON.parse(got.asked) as Query).table === query.table;
	return {
		value: here || same ? got?.value : undefined,
		error: here ? got.error : undefined,
		late: !here && query !== undefined,
		retry: () => setAgain(again + 1),
	};
}

/** Every table there is, the rows of one of them, and everything about the row that is chosen. */
export function Tables(props: TablesProps) {
	const { label, tables, marks = [], load, open, onTable } = props;
	const host = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	const start = tables.find((table) => table.id === open) ?? firstOf(tables);
	const [view, setView] = useState<View | undefined>(() => start && viewOf(start));
	const [before, setBefore] = useState<readonly View[]>([]);
	const table = tables.find((one) => one.id === view?.table);
	// Another tile, or a step back, names another table.
	const last = useRef(open);
	useEffect(() => {
		if (last.current === open) return;
		last.current = open;
		const to = tables.find((one) => one.id === open);
		if (!to || to.id === view?.table) return;
		if (view) setBefore([...before, view]);
		setView(viewOf(to));
	}, [open, tables, view, before]);
	const go = (next: View, back = false) => {
		if (view) setBefore(back ? before.slice(0, -1) : [...before, view]);
		setView(next);
		const to = tables.find((one) => one.id === next.table);
		if (!to || to.id === view?.table) return;
		last.current = to.id;
		onTable?.(to);
	};
	const narrow = width > 0 && width < PHONE;
	const row = view?.row;
	return (
		<State {...props} empty={!table || !view ? (props.empty ?? "There are no tables.") : undefined}>
			<div
				ref={host}
				className={css.tables}
				data-kit="tables"
				data-narrow={narrow || undefined}
				data-row={row !== undefined || undefined}
			>
				{table && view && width > 0 && (
					<>
						<List {...{ label, tables, marks, narrow }} open={table.id} onOpen={(to) => go(viewOf(to))} />
						<Rows
							key={`${table.id} ${before.length}`}
							{...{ table, tables, marks, view, load, go }}
							set={(more) => setView({ ...view, ...more })}
							back={before.length > 0 ? () => go(before.at(-1)!, true) : undefined}
						/>
						{row && (
							<Chosen
								{...{ table, tables, marks, row, load, go }}
								key={JSON.stringify(row)}
								onClose={() => setView({ ...view, row: undefined })}
							/>
						)}
					</>
				)}
			</div>
		</State>
	);
}

/** Stays in sight while there is room for all of it, and goes with the page where there is not. */
function Side({
	children,
	className,
	label,
}: {
	readonly children: ReactNode;
	readonly className?: string | undefined;
	readonly label: string;
}) {
	const host = useRef<HTMLDivElement>(null);
	const { height } = useSize(host);
	const over = typeof innerHeight === "number" ? Math.min(0, innerHeight - SIDES - height) : 0;
	return (
		<section
			ref={host}
			aria-label={label}
			className={`${css.side} ${className ?? ""}`}
			style={{ insetBlockStart: `${over < 0 ? over - SIDES * 2 : 0}px` }}
		>
			{children}
		</section>
	);
}

function List(props: {
	readonly label: string;
	readonly tables: readonly Table[];
	readonly marks: readonly Mark[];
	readonly narrow: boolean;
	readonly open: string;
	readonly onOpen: (table: Table) => void;
}) {
	const { label, tables, marks, narrow, open, onOpen } = props;
	const [text, setText] = useState("");
	const [folded, setFolded] = useState<readonly string[]>([]);
	const words = text.toLowerCase().split(/\s+/).filter(Boolean);
	const found = tables.filter((table) => {
		const all = [table.id, table.label, table.group ?? ""].join(" ").toLowerCase();
		return words.every((word) => all.includes(word));
	});
	if (narrow)
		return (
			<label className={css.choose}>
				Table
				<select
					value={open}
					onChange={(event) => onOpen(tables.find((table) => table.id === event.currentTarget.value)!)}
				>
					{[...Map.groupBy(tables, (table) => table.group ?? "")].map(([group, some]) => (
						<optgroup key={group} label={group || label}>
							{some.map((table) => (
								<option key={table.id} value={table.id}>
									{table.label}, {number(table.rows)}
								</option>
							))}
						</optgroup>
					))}
				</select>
			</label>
		);
	return (
		<Side label={label} className={css.list}>
			<Search
				aria-label="Search tables"
				density="compact"
				placeholder="Search"
				rootClassName={css.search!}
				value={text}
				onChange={(event) => setText(event.currentTarget.value)}
			/>
			{marks.length > 0 && <MarkKey marks={marks} />}
			{found.length === 0 && <p className={kit.quiet}>No table is called that.</p>}
			{[...Map.groupBy(found, (table) => table.group ?? "")].map(([group, some]) => {
				const shut = folded.includes(group) && !text;
				return (
					<div key={group}>
						{group && (
							<button
								type="button"
								className={css.group}
								aria-expanded={!shut}
								onClick={() => setFolded(shut ? folded.filter((one) => one !== group) : [...folded, group])}
							>
								<span aria-hidden="true">{shut ? "▸" : "▾"}</span> {group}
							</button>
						)}
						{!shut && (
							<ul>
								{some.map((table) => (
									<li key={table.id}>
										<button
											type="button"
											className={css.name}
											aria-current={table.id === open || undefined}
											title={table.help ?? table.label}
											onClick={() => table.id !== open && onOpen(table)}
										>
											<Square marks={marks} id={table.mark} />
											<span className={kit.cut}>{table.label}</span>
											<small>{number(table.rows)}</small>
										</button>
									</li>
								))}
							</ul>
						)}
					</div>
				);
			})}
		</Side>
	);
}

const restricted = "Restricted";
const said = (row: Row, column: TableColumn) => (column.restricted ? restricted : show(row[column.id], column));

type Going = {
	readonly table: Table;
	readonly tables: readonly Table[];
	readonly marks: readonly Mark[];
	readonly load: TablesProps["load"];
	readonly go: (view: View) => void;
};
/** Opens another table where a column has this value, and its row, if there is only one. */
async function follow({ tables, load, go }: Going, to: string, column: string, is: Json) {
	const table = tables.find((one) => one.id === to)!;
	const next = viewOf(table, [{ column, is }]);
	const only = await load({ table: to, where: next.given, offset: 0, limit: 2 }).then(
		({ rows = [], total }) => (total === 1 ? rows[0] : undefined),
		() => undefined, // the table itself says what is wrong
	);
	go(only ? { ...next, row: only } : next);
}

function Rows(
	props: Going & {
		readonly view: View;
		readonly set: (more: Partial<View>) => void;
		readonly back: (() => void) | undefined;
	},
) {
	const { table, tables, marks, view, load, set, back } = props;
	const host = useRef<HTMLDivElement>(null);
	const sql = useRef<HTMLPreElement>(null);
	const { width } = useSize(host);
	const [typed, setTyped] = useState(view.typed);
	const [copied, setCopied] = useState(false);
	const [file, setFile] = useState<string>();
	const alive = useRef(true);
	useEffect(() => {
		alive.current = true;
		return () => {
			alive.current = false;
		};
	}, []);
	const setNow = useRef(set);
	setNow.current = set;
	useEffect(() => {
		if (typed === view.typed) return;
		const timer = setTimeout(() => setNow.current({ typed, page: 0, inner: 0, within: undefined }), STILL);
		return () => clearTimeout(timer);
	}, [typed, view.typed]);

	const { group, within, sort, given } = view;
	const where = useMemo(
		() => [...given, ...conditions(table.columns, view.typed)],
		[given, table.columns, view.typed],
	);
	const query: Query = {
		table: table.id,
		where,
		...(group ? { group } : sort && { sort }),
		offset: view.page * PAGE,
		limit: PAGE,
	};
	const got = useAnswer(query, load, table);
	const deeper: Query | undefined =
		group && within
			? {
					table: table.id,
					where: [...where, { column: group, is: within.value }],
					...(sort && { sort }),
					offset: view.inner * PAGE,
					limit: PAGE,
				}
			: undefined;
	const inside = useAnswer(deeper, load, table);
	const total = got.value?.total;
	const rows = (group ? inside.value?.rows : got.value?.rows) ?? [];

	const can = table.columns.filter((column) => !column.restricted);
	const chosen = view.columns;
	const need = widths(table.columns, rows, true);
	const wide = (column: TableColumn) => Math.max(LEAST[column.kind ?? "text"], need.get(column.id)!);
	const fitting = () => {
		let room = width;
		return table.columns.filter((column, i) => {
			room -= wide(column);
			return i < 2 || room >= 0;
		});
	};
	const shown = chosen ? table.columns.filter((column) => chosen.includes(column.id)) : fitting();
	const sum = shown.reduce((all, column) => all + wide(column), 0);
	// More columns than there is room for are drawn smaller, all of them: nothing scrolls sideways.
	const scale = sum > width && width > 0 ? Math.floor((width / sum) * 1000) / 1000 : 1;
	const links = new Map((table.links ?? []).map((link) => [link.column, link]));
	const names = new Map(table.columns.map((column) => [column.id, column]));
	const text = sqlOf(
		deeper ?? query,
		chosen && shown.length < table.columns.length ? shown.map((column) => column.id) : undefined,
	);
	const filtered = where.length > 0;

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(text);
			setCopied(true);
			setTimeout(() => alive.current && setCopied(false), 1500);
		} catch {
			// Not allowed here: it is selected, for the reader to copy.
			getSelection()?.selectAllChildren(sql.current!);
		}
	};
	const save = async () => {
		const parts: Row[] = [];
		const columns = chosen ? shown : table.columns;
		try {
			for (let offset = 0; ; offset += BATCH) {
				setFile(offset === 0 ? "Exporting" : `Exporting, ${number(offset)} of ${number(total ?? 0)}`);
				const { sort: _, ...plain } = deeper ?? query;
				const { group: __, ...all } = plain;
				const asked: Query = { ...all, ...(sort && { sort }), offset, limit: BATCH };
				const value = await load(asked);
				const wrong = wrongRows(table, asked, value);
				if (wrong) throw new Error(wrong);
				if (!alive.current) return;
				parts.push(...value.rows!);
				if (parts.length >= value.total || value.rows!.length === 0) break;
			}
			const url = URL.createObjectURL(new Blob([csv(columns, parts, heading)], { type: "text/csv" }));
			const link = Object.assign(document.createElement("a"), { href: url, download: `${table.id}.csv` });
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 10_000);
			setFile(undefined);
		} catch (problem) {
			if (alive.current) setFile(`No file: ${problem instanceof Error ? problem.message : String(problem)}`);
		}
	};
	const line = (row: Row, i: number) => {
		const on = view.row !== undefined && JSON.stringify(view.row) === JSON.stringify(row);
		const press = () => set({ row: on ? undefined : row });
		return (
			<tr
				key={i}
				tabIndex={0}
				aria-selected={on}
				onClick={() => getSelection()?.isCollapsed !== false && press()}
				onKeyDown={(event) => {
					if (event.target !== event.currentTarget) return;
					const { currentTarget: at, key } = event;
					if (key === "Enter" || key === " ") press();
					else if (key === "ArrowDown") (at.nextElementSibling as HTMLElement | null)?.focus();
					else if (key === "ArrowUp") (at.previousElementSibling as HTMLElement | null)?.focus();
					else return;
					event.preventDefault();
				}}
			>
				{shown.map((column) => {
					const link = links.get(column.id);
					const value = row[column.id];
					const text = said(row, column);
					const leads = link && !column.restricted && value !== null && value !== undefined;
					return (
						<td key={column.id} title={text} data-number={column.kind === "number" || undefined}>
							{leads && tables.some((one) => one.id === link.table) ? (
								<button
									type="button"
									className={kit.link}
									onClick={(event) => {
										event.stopPropagation();
										void follow(props, link.table, link.to, value);
									}}
								>
									{text}
								</button>
							) : (
								text
							)}
						</td>
					);
				})}
			</tr>
		);
	};
	const paged = (page: number, count: number, turn: (page: number) => void) => <Pages {...{ page, count, turn }} />;
	const groups = got.value?.groups ?? [];
	const all = group ? (got.value?.of ?? 0) : (total ?? 0);
	return (
		<section className={css.rows} aria-label={table.label}>
			<div className={css.head}>
				{back && (
					<Button hierarchy="tertiary" density="compact" onClick={back}>
						‹ Back
					</Button>
				)}
				<h3 className={kit.heading}>
					<Square marks={marks} id={table.mark} />
					<Help says={table.help}>{table.label}</Help>
				</h3>
				<output className={kit.quiet}>
					{total === undefined
						? ""
						: filtered
							? `${number(total)} of ${number(table.rows)} rows`
							: `${number(total)} rows`}
				</output>
				<Pick
					label="Group by"
					value={group ?? ""}
					options={[
						{ value: "", label: "Nothing" },
						...can.map((column) => ({ value: column.id, label: column.label })),
					]}
					onPick={(id) => set({ group: id || undefined, within: undefined, page: 0, inner: 0 })}
				/>
				<Dropdown.Root
					multiple
					value={shown.map((column) => column.id)}
					onValueChange={(ids) => ids.length > 0 && set({ columns: ids })}
				>
					<Dropdown.Trigger aria-label="Columns" density="compact" className={kit.pick}>
						<span className={kit.quiet}>Columns</span>
						{shown.length} of {table.columns.length}
						<Dropdown.Icon />
					</Dropdown.Trigger>
					<Options options={table.columns.map((column) => ({ value: column.id, label: column.label }))} />
				</Dropdown.Root>
				<Button hierarchy="secondary" density="compact" onClick={copy}>
					{copied ? "Copied" : "Copy SQL"}
				</Button>
				<Button hierarchy="secondary" density="compact" disabled={file?.startsWith("Exp") ?? false} onClick={save}>
					Export CSV
				</Button>
				{file && <output className={kit.quiet}>{file}</output>}
				{given.map((one) => (
					<Button
						key={one.column}
						hierarchy="tertiary"
						density="compact"
						onClick={() =>
							set({ given: given.filter((other) => other !== one), page: 0, inner: 0, within: undefined })
						}
					>
						{`${names.get(one.column)?.label ?? one.column}: ${show(one.is, names.get(one.column))} ×`}
					</Button>
				))}
				{Object.values(typed).some(({ a, b }) => a || b) && (
					<Button hierarchy="tertiary" density="compact" onClick={() => setTyped({})}>
						Clear filters
					</Button>
				)}
			</div>
			<pre ref={sql} className={css.sql}>
				{text}
			</pre>
			<div ref={host} data-late={got.late || inside.late || undefined} aria-busy={got.late || undefined}>
				<table className={css.table} style={{ zoom: scale } as CSSProperties} data-kit-scale={scale}>
					<colgroup>
						{shown.map((column) => (
							<col key={column.id} style={{ inlineSize: `${wide(column)}px` }} />
						))}
					</colgroup>
					<thead>
						<tr>
							{shown.map((column) => {
								const by = sort?.column === column.id ? sort : undefined;
								const down = column.kind === "number";
								const next = !by ? { desc: down } : by.desc === down ? { desc: !down } : undefined;
								return (
									<th
										key={column.id}
										scope="col"
										data-number={down || undefined}
										aria-sort={by ? (by.desc ? "descending" : "ascending") : "none"}
									>
										<button
											type="button"
											className={css.sort}
											disabled={column.restricted}
											title={column.help ?? heading(column)}
											data-help={column.help ? true : undefined}
											onClick={() =>
												set({ sort: next && { column: column.id, ...next }, page: 0, inner: 0 })
											}
										>
											{by && <span aria-hidden="true">{by.desc ? "↓ " : "↑ "}</span>}
											{heading(column)}
										</button>
									</th>
								);
							})}
						</tr>
						<tr>
							{shown.map((column) => {
								const now = typed[column.id] ?? {};
								const box = (at: "a" | "b", name: string, hint: string) => (
									<input
										aria-label={name}
										placeholder={hint}
										value={now[at] ?? ""}
										aria-invalid={
											(ranged(column) && bound(column, now[at], at === "b") === null) || undefined
										}
										onChange={(event) =>
											setTyped({ ...typed, [column.id]: { ...now, [at]: event.currentTarget.value } })
										}
									/>
								);
								return (
									<td key={column.id}>
										{!column.restricted && (
											<div className={css.boxes}>
												{ranged(column) ? (
													<>
														{box("a", `${column.label} from`, "from")}
														{box("b", `${column.label} to`, "to")}
													</>
												) : (
													box("a", `${column.label} has`, "")
												)}
											</div>
										)}
									</td>
								);
							})}
						</tr>
					</thead>
					<tbody>
						{!group && !got.error && rows.map(line)}
						{group &&
							groups.flatMap(({ value, rows: many }) => {
								const on = within !== undefined && within.value === value;
								const column = names.get(group)!;
								return [
									<tr key={`group ${JSON.stringify(value)}`} className={css.fold}>
										<td colSpan={shown.length}>
											<button
												type="button"
												aria-expanded={on}
												onClick={() => set({ within: on ? undefined : { value }, inner: 0 })}
											>
												<span aria-hidden="true">{on ? "▾" : "▸"}</span> {show(value, column)}
												<small>{number(many)}</small>
											</button>
										</td>
									</tr>,
									...(on && !inside.error ? rows.map(line) : []),
									...(on && many > PAGE
										? [
												<tr key="pages" className={css.more}>
													<td colSpan={shown.length}>
														{paged(view.inner, many, (inner) => set({ inner }))}
													</td>
												</tr>,
											]
										: []),
								];
							})}
					</tbody>
				</table>
				{(got.error ?? inside.error) ? (
					<State error={got.error ?? inside.error} onRetry={got.error ? got.retry : inside.retry} />
				) : got.value === undefined ? (
					<State loading />
				) : (
					total === 0 && <State empty={filtered ? "No rows match these filters." : "This table has no rows."} />
				)}
			</div>
			{all > PAGE && !got.error && paged(view.page, all, (page) => set({ page, within: undefined, inner: 0 }))}
		</section>
	);
}

/** 1–100 of 412, and the pages around this one. */
function Pages({
	page,
	count,
	turn,
}: {
	readonly page: number;
	readonly count: number;
	readonly turn: (page: number) => void;
}) {
	const last = Math.ceil(count / PAGE) - 1;
	const near = [...new Set([0, page - 1, page, page + 1, last])].filter((n) => n >= 0 && n <= last);
	return (
		<nav className={css.pages} aria-label="Pages">
			<span>{`${number(page * PAGE + 1)}–${number(Math.min(count, (page + 1) * PAGE))} of ${number(count)}`}</span>
			<Button hierarchy="tertiary" density="compact" disabled={page === 0} onClick={() => turn(page - 1)}>
				Previous
			</Button>
			{near.map((n, i) => (
				<span key={n}>
					{i > 0 && n - near[i - 1]! > 1 && "… "}
					<button type="button" aria-current={n === page || undefined} onClick={() => turn(n)}>
						{number(n + 1)}
					</button>
				</span>
			))}
			<Button hierarchy="tertiary" density="compact" disabled={page === last} onClick={() => turn(page + 1)}>
				Next
			</Button>
		</nav>
	);
}

/** Every field of one row, and the rows of other tables that belong to it. */
function Chosen(props: Going & { readonly row: Row; readonly onClose: () => void }) {
	const { table, tables, marks, row, load, onClose } = props;
	const ways = useMemo(
		() =>
			relations(tables, table).filter(({ from }) => {
				const column = table.columns.find((one) => one.id === from);
				return !column?.restricted && row[from] !== null && row[from] !== undefined;
			}),
		[tables, table, row],
	);
	const [counts, setCounts] = useState<Readonly<Record<number, number | null>>>({});
	// biome-ignore lint/correctness/useExhaustiveDependencies: `load` is a new function per render; the row is what counts
	useEffect(() => {
		let live = true;
		ways.forEach((way, i) => {
			const where = [{ column: way.column, is: row[way.from]! }];
			load({ table: way.table, where, offset: 0, limit: 1 }).then(
				({ total }) => live && setCounts((was) => ({ ...was, [i]: total })),
				() => live && setCounts((was) => ({ ...was, [i]: null })),
			);
		});
		return () => {
			live = false;
		};
	}, [ways]);
	return (
		<Side label="Row" className={css.row}>
			<header>
				<h3 className={kit.heading}>{said(row, table.columns[0]!)}</h3>
				<Button hierarchy="tertiary" density="compact" aria-label="Close" onClick={onClose}>
					×
				</Button>
			</header>
			<dl>
				{table.columns.map((column) => (
					<div key={column.id}>
						<dt>
							<Help says={column.help}>{heading(column)}</Help>
						</dt>
						<dd>{said(row, column)}</dd>
					</div>
				))}
			</dl>
			{ways.length > 0 && (
				<>
					<h3 className={kit.heading}>Linked rows</h3>
					<ul>
						{ways.map((way, i) => {
							const to = tables.find((one) => one.id === way.table)!;
							const by = to.columns.find((column) => column.id === way.column)?.label ?? way.column;
							return (
								<li key={`${way.table} ${way.column} ${way.from}`}>
									<button
										type="button"
										className={css.name}
										disabled={counts[i] === 0}
										title={`${to.label}, by ${by}`}
										onClick={() => void follow(props, way.table, way.column, row[way.from]!)}
									>
										<Square marks={marks} id={to.mark} />
										<span className={kit.cut}>{to.label}</span>
										<small>{counts[i] === undefined ? "" : show(counts[i])}</small>
									</button>
								</li>
							);
						})}
					</ul>
				</>
			)}
		</Side>
	);
}
