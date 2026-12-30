// A table of records on AG Grid Community. Search, sort, grouping with subtotals and the choice of columns are ours
// (group.ts), so nothing needs a licence. AG Grid runs in its "legacy" theme mode: its styles come as files, as Roam's
// page allows no style elements.
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-quartz-no-font.css";
import { Button, Dropdown, Search } from "@earendil-works/elanor-react";
import {
	AllCommunityModule,
	type ColDef,
	createGrid,
	type GridApi,
	type ICellRendererParams,
	ModuleRegistry,
} from "ag-grid-community";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { isRed, number, show } from "./format.ts";
import { type Column, type Line, lines, type Sort, search, totals } from "./group.ts";
import css from "./kit.module.css";
import { type Mark, MarkKey, markClass } from "./marks.tsx";
import { State } from "./state.tsx";
import type { Open, Row, Status } from "./types.ts";
import { useSize } from "./use-size.ts";
import { CLOSE, heading, widths } from "./widths.ts";

ModuleRegistry.registerModules([AllCommunityModule]);

/** What a reader changed about a grid. Plain data, to keep and hand back. */
export type GridView = {
	readonly groupBy?: readonly string[];
	readonly sort?: Sort | undefined;
	readonly hidden?: readonly string[];
	readonly order?: readonly string[];
	readonly widths?: { readonly [column: string]: number };
};

export type GridProps = Status & {
	readonly label: string;
	readonly rows: readonly Row[];
	readonly columns: readonly GridColumn[];
	/** A square before each name, coloured by what stands in `column`: one of `kinds`, in the order of their colours. */
	readonly marks?: { readonly column: string; readonly kinds: readonly Mark[] };
	/** Columns a reader may group by. */
	readonly groups?: readonly string[];
	readonly view?: GridView;
	readonly onView?: ((view: GridView) => void) | undefined;
	/** Search, grouping and the choice of columns above the table. */
	readonly toolbar?: boolean;
	/** The column holding the id a row opens; a row's own `id` if left out. */
	readonly opens?: string;
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
	/** A name in a column that leads somewhere was pressed: the column, and the row's `id`. */
	readonly onLink?: ((column: string, id: string) => void) | undefined;
};

/** A column, and the one that says where its value is out of line. */
export type GridColumn = Column & { readonly flag?: string };
type Cell = ICellRendererParams<Line>;
/** Lines drawn at once. More of them come at a press, so that a very long answer doesn't hold up the page. */
const MANY = 500;
const element = (tag: string, className: string | undefined, text = "") => {
	const made = document.createElement(tag);
	if (className) made.className = className;
	made.textContent = text;
	return made;
};

export function Grid(props: GridProps) {
	const { label, rows, columns, marks, groups = [], toolbar = false, opens = "id" } = props;
	const { selected, onOpen, onLink } = props;
	const host = useRef<HTMLDivElement>(null);
	const api = useRef<GridApi<Line>>(undefined);
	const { width } = useSize(host);
	const [many, setMany] = useState(MANY);
	const [view, setView] = useState<GridView>(props.view ?? {});
	const [text, setText] = useState("");
	const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());

	const hidden = useMemo(
		() => view.hidden ?? columns.filter((c) => c.hidden).map((c) => c.id),
		[view.hidden, columns],
	);
	const found = useMemo(() => search(rows, columns, text), [rows, columns, text]);
	const shown = useMemo(
		// What a search finds is never left in a folded group.
		() => lines(found, columns, { groupBy: view.groupBy ?? [], sort: view.sort, ...(text ? {} : { closed }) }),
		[found, columns, view.groupBy, view.sort, closed, text],
	);
	const bottom = useMemo((): Line[] => {
		if (!columns.some((c) => c.total) || found.length < 2) return [];
		return [
			{
				key: "total",
				level: 0,
				row: totals(found, columns),
				group: { label: "Total", count: found.length, open: true },
			},
		];
	}, [found, columns]);

	// Each column as wide as what it holds. Where that is too much, headers take two lines before anything is cut.
	const visible = useMemo(() => columns.filter((c) => !hidden.includes(c.id)), [columns, hidden]);
	const sized = (two: boolean, close = false) => {
		const some = widths(visible, rows, two, view.groupBy, close);
		const first = visible[0]?.id;
		// Beside its name stands a square.
		return marks && first !== undefined ? some.set(first, some.get(first)! + 15) : some;
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: what `sized` reads
	const roomy = useMemo(() => sized(false), [visible, rows, view.groupBy, marks]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: what `sized` reads
	const tight = useMemo(() => sized(true), [visible, rows, view.groupBy, marks]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: what `sized` reads
	const closest = useMemo(() => sized(true, true), [visible, rows, view.groupBy, marks]);
	const sum = (some: ReadonlyMap<string, number>, written = false) =>
		visible.reduce((all, c) => all + (view.widths?.[c.id] ?? (written ? c.width : undefined) ?? some.get(c.id)!), 0);
	const compact = width > 0 && sum(roomy, true) > width;
	// Then the columns stand closer, before anything is drawn smaller. On a phone it is drawn so small that they need the air.
	const close = compact && sum(tight) > width && width > sum(closest) * 0.6;
	const need = close ? closest : compact ? tight : roomy;
	// What is still too wide is drawn smaller, all of it: a table never scrolls.
	const scale = compact ? Math.min(1, (width - 2) / sum(need)) : 1;
	const line = Math.round(30 * scale);
	const lifted = compact && visible.some((c) => heading(c).length * 7.2 + 36 > need.get(c.id)!);
	const head = Math.round((lifted ? 46 : 32) * scale);
	// As tall as its rows. A search leaves it as tall as it was.
	const drawn = useMemo(() => shown.slice(0, many), [shown, many]);
	const kept = useRef(0);
	if (!text) kept.current = drawn.length;
	const natural = head + Math.max(2, kept.current, drawn.length) * line + (bottom.length > 0 ? line + 1 : 0) + 2;

	const change = (next: GridView) => {
		setView(next);
		props.onView?.(next);
	};
	const press = (line: Line | undefined) => {
		if (!line || line.key === "total") return;
		if (!line.group) return onOpen?.(String(line.row[opens] ?? ""));
		if (text) return;
		const next = new Set(closed);
		if (!next.delete(line.key)) next.add(line.key);
		setClosed(next);
	};
	// What AG Grid calls back reads the last render through this.
	const link = (column: string, line: Line | undefined): boolean => {
		const leads = columns.find((c) => c.id === column)?.opens !== undefined;
		if (!onLink || !leads || !line || line.group || (line.row[column] ?? null) === null) return false;
		onLink(column, String(line.row.id));
		return true;
	};
	const now = useRef({ press, link, change, view, selected, opens, scale });
	now.current = { press, link, change, view, selected, opens, scale };

	const linked = onLink !== undefined;
	const defs = useMemo((): ColDef<Line>[] => {
		const order = [...(view.order ?? []), ...columns.map((c) => c.id)];
		const sorted = columns.toSorted((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
		return sorted.map((column) => {
			const first = column.id === columns[0]?.id;
			const right = column.kind === "number";
			const size = need.get(column.id) ?? 104;
			const atLeast = Math.floor(size * scale);
			// A width written for a wide screen says nothing about a narrow one.
			const fixed = view.widths?.[column.id] ?? (compact ? undefined : column.width);
			return {
				colId: column.id,
				headerName: heading(column),
				headerTooltip: column.help ?? heading(column),
				...(column.help && { headerClass: [css.helped!, ...(right ? ["ag-right-aligned-header"] : [])] }),
				hide: hidden.includes(column.id),
				...(fixed === undefined
					? { flex: atLeast, minWidth: atLeast }
					: { width: Math.floor(fixed * scale), minWidth: Math.floor(48 * scale) }),
				wrapHeaderText: lifted,
				type: right ? "rightAligned" : [],
				sort: view.sort?.column === column.id ? (view.sort.desc ? "desc" : "asc") : null,
				sortingOrder: right ? ["desc", "asc", null] : ["asc", "desc", null],
				// The rows come sorted already, under their groups.
				comparator: () => 0,
				valueGetter: ({ data }) => (first && data?.group ? data.group.label : (data?.row[column.id] ?? null)),
				cellRenderer: ({ data, value }: Cell) => {
					if (first && data?.group && data.key !== "total") {
						const cell = element("span", css.groupCell);
						cell.style.paddingInlineStart = `${data.level * 16 * scale}px`;
						cell.append(element("span", css.fold, data.group.open ? "▾" : "▸"), element("span", css.cut, value));
						cell.append(element("span", css.count, number(data.group.count)));
						return cell;
					}
					if (value === null && data?.group) return "";
					const said = show(value, column);
					const cell = element(
						"span",
						column.kind === "tag"
							? css.tag
							: isRed(value, column) || (column.flag && data?.row[column.flag])
								? css.negative
								: undefined,
						said,
					);
					cell.title = said;
					if (column.opens !== undefined && linked && value !== null && value !== undefined && !data?.group) {
						const to = element("button", css.link, said);
						to.setAttribute("type", "button");
						to.tabIndex = -1; // the arrow keys and Enter reach it as a cell
						to.addEventListener("click", (event) => {
							event.stopPropagation(); // the row has a press of its own
							now.current.link(column.id, data);
						});
						cell.replaceChildren(to);
					}
					if (column.flag && data?.row[column.flag] && !data.group) cell.classList.add(css.flagged!);
					const square = first && marks && !data?.group && markClass(marks.kinds, data?.row[marks.column]);
					if (square) cell.prepend(element("i", square));
					if (first && data && data.level > 0) {
						cell.classList.add(css.leaf!);
						cell.style.paddingInlineStart = `${data.level * 16 * scale}px`;
					}
					return cell;
				},
			} satisfies ColDef<Line>;
		});
	}, [columns, hidden, compact, scale, need, lifted, view, linked, marks]);

	useEffect(() => {
		if (!host.current) return;
		const grid = createGrid<Line>(host.current, {
			theme: "legacy",
			getRowId: ({ data }) => data.key,
			rowHeight: 30,
			suppressMaxRenderedRowRestriction: true,
			headerHeight: 32,
			animateRows: false,
			tooltipShowDelay: 300,
			suppressMovableColumns: false,
			suppressDragLeaveHidesColumns: true,
			defaultColDef: { resizable: true, sortable: true, suppressHeaderMenuButton: true },
			icons: { sortAscending: "↑", sortDescending: "↓", sortUnSort: "" },
			suppressNoRowsOverlay: true,
			// It is as tall and as wide as what it holds. Were a scrollbar let in for a moment, as while the page's own comes,
			// the room it takes would call for the other one, and the two would keep each other there.
			suppressHorizontalScroll: true,
			scrollbarWidth: 0,
			rowClassRules: {
				[css.groupRow!]: ({ data }) => data?.group !== undefined,
				[css.topRow!]: ({ data }) => data?.group !== undefined && data.level === 0 && data.key !== "total",
				[css.selectedRow!]: ({ data }) =>
					data !== undefined && !data.group && now.current.selected === String(data.row[now.current.opens]),
			},
			onRowClicked: ({ data }) => now.current.press(data),
			onCellKeyDown: (told) => {
				const { event, data } = told;
				if (!(event instanceof KeyboardEvent) || event.key !== "Enter") return;
				if (!("column" in told) || !now.current.link(told.column.getColId(), data)) now.current.press(data);
			},
			onSortChanged: ({ api: grid, source }) => {
				if (source === "gridOptionsChanged" || source === "gridOptionsUpdated") return;
				const by = grid.getColumnState().find((c) => c.sort);
				const sort = by && { column: by.colId, desc: by.sort === "desc" };
				now.current.change({ ...now.current.view, sort });
			},
			onColumnResized: ({ finished, source, column }) => {
				if (!finished || source !== "uiColumnResized" || !column) return;
				const { view: held } = now.current;
				now.current.change({
					...held,
					widths: { ...held.widths, [column.getColId()]: Math.round(column.getActualWidth() / now.current.scale) },
				});
			},
			onColumnMoved: ({ finished, source, api: grid }) => {
				if (!finished || source !== "uiColumnMoved") return;
				now.current.change({ ...now.current.view, order: grid.getColumnState().map((c) => c.colId) });
			},
		});
		api.current = grid;
		return () => {
			api.current = undefined;
			grid.destroy();
		};
	}, []);
	useEffect(() => api.current?.setGridOption("columnDefs", defs), [defs]);
	useEffect(() => api.current?.setGridOption("headerHeight", head), [head]);
	useEffect(() => {
		api.current?.setGridOption("rowHeight", line);
		api.current?.resetRowHeights();
	}, [line]);
	useEffect(() => api.current?.setGridOption("rowData", drawn), [drawn]);
	useEffect(() => api.current?.setGridOption("pinnedBottomRowData", bottom), [bottom]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: the mark on the open row, drawn again when it moves
	useEffect(() => api.current?.redrawRows(), [selected, drawn]);

	const levels = view.groupBy ?? [];
	const name = (id: string) => columns.find((c) => c.id === id)?.label ?? id;
	const nothing = !props.loading && !props.error && found.length === 0;
	return (
		<div className={css.fill} data-kit="grid">
			{toolbar && (
				<div className={css.toolbar}>
					<Search
						aria-label={`Search ${label}`}
						density="compact"
						placeholder="Search"
						rootClassName={css.search!}
						value={text}
						onChange={(event) => setText(event.currentTarget.value)}
					/>
					{[...levels, ""].slice(0, groups.length).map((by, i) => (
						<Pick
							// biome-ignore lint/suspicious/noArrayIndexKey: a level is its place
							key={i}
							label={i === 0 ? "Group by" : "then by"}
							value={by}
							options={[
								{ value: "", label: i === 0 ? "No groups" : "Nothing" },
								...groups
									.filter((id) => !levels.slice(0, i).includes(id))
									.map((id) => ({ value: id, label: name(id) })),
							]}
							onPick={(id) => {
								setClosed(new Set());
								// A level picked again further down moves up to here. Without this one, those under it go too.
								const below = levels.slice(i + 1).filter((level) => level !== id);
								change({ ...view, groupBy: id ? [...levels.slice(0, i), id, ...below] : levels.slice(0, i) });
							}}
						/>
					))}
					<Dropdown.Root
						multiple
						value={columns.map((c) => c.id).filter((id) => !hidden.includes(id))}
						onValueChange={(ids) =>
							change({ ...view, hidden: columns.map((c) => c.id).filter((id, i) => i > 0 && !ids.includes(id)) })
						}
					>
						<Dropdown.Trigger aria-label="Columns" density="compact" className={css.pick}>
							Columns
							<Dropdown.Icon />
						</Dropdown.Trigger>
						<Options options={columns.slice(1).map((c) => ({ value: c.id, label: c.label }))} />
					</Dropdown.Root>
					{levels.length > 0 && !text && (
						<Button
							hierarchy="tertiary"
							density="compact"
							onClick={() => {
								const all = lines(found, columns, { groupBy: levels });
								setClosed(new Set(all.filter((line) => line.group).map((line) => line.key)));
							}}
						>
							Fold all
						</Button>
					)}
					{closed.size > 0 && !text && (
						<Button hierarchy="tertiary" density="compact" onClick={() => setClosed(new Set())}>
							Unfold all
						</Button>
					)}
					<span className={css.quiet}>
						{found.length === rows.length
							? number(rows.length)
							: `${number(found.length)} of ${number(rows.length)}`}
					</span>
				</div>
			)}
			{marks && <MarkKey marks={marks.kinds} />}
			<State
				{...props}
				empty={nothing ? (rows.length ? "Nothing matches this search." : (props.empty ?? "No rows.")) : undefined}
				over
			>
				<section
					ref={host}
					aria-label={label}
					className={`ag-theme-quartz ${css.grid}`}
					data-kit-scale={scale}
					style={
						{
							blockSize: `${natural}px`,
							"--scale": scale,
							...(close && { "--pad": `${CLOSE}px` }),
						} as CSSProperties
					}
				/>
			</State>
			{shown.length > many && (
				<Button hierarchy="tertiary" density="compact" onClick={() => setMany(many + MANY)}>
					{`Show more. ${number(shown.length - many)} are left`}
				</Button>
			)}
		</div>
	);
}

type Option = { readonly value: string; readonly label: string };

export function Options({ options }: { readonly options: readonly Option[] }) {
	return (
		<Dropdown.Portal>
			<Dropdown.Positioner>
				<Dropdown.Popup>
					<Dropdown.List>
						{options.map(({ value, label }) => (
							<Dropdown.Item key={value} value={value}>
								<Dropdown.ItemText>{label}</Dropdown.ItemText>
								<Dropdown.ItemIndicator />
							</Dropdown.Item>
						))}
					</Dropdown.List>
				</Dropdown.Popup>
			</Dropdown.Positioner>
		</Dropdown.Portal>
	);
}

/** One choice of several, its label before it. */
export function Pick(props: {
	readonly label: string;
	readonly value: string;
	readonly options: readonly Option[];
	readonly onPick: (value: string) => void;
}) {
	const { label, value, options, onPick } = props;
	return (
		<Dropdown.Root value={value} onValueChange={(picked) => onPick(picked ?? "")}>
			<Dropdown.Trigger aria-label={label} density="compact" className={css.pick}>
				<span className={css.quiet}>{label}</span>
				{options.find((option) => option.value === value)?.label ?? value}
				<Dropdown.Icon />
			</Dropdown.Trigger>
			<Options options={options} />
		</Dropdown.Root>
	);
}
