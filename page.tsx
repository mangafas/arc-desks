// A page: an answer that says which answers to show and how. Each tile asks for itself, so a slow one holds up only
// itself, and one that can't be drawn says why in its place.
// First, so that AG Grid’s styles come before the kit’s, which change them.
import "./ui/grid.tsx";
import { Button } from "@earendil-works/elanor-react";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import {
	type CSSProperties,
	type MouseEvent,
	type ReactNode,
	useContext,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import type { Go } from "./answer.tsx";
import { arranged, type Card, isArranged, readCards, withPart, writeCards } from "./arrange.ts";
import css from "./board.module.css";
import type { Shown } from "./contract.ts";
import type { Doing } from "./doing.tsx";
import { Drawn } from "./drawn.tsx";
import {
	calledBy,
	filled,
	fits,
	labelsOf,
	linksOf,
	nothing,
	type Part,
	pageAt,
	pageProblems,
	partsOf,
	pressable,
	specOf,
	spoken,
	titleLeads,
	titleOf,
} from "./kit/fit.ts";
import type { Page, TabNote, Tile } from "./kit/specs.ts";
import { messages } from "./messages.ts";
import { ALL, asksWith, CARDS, CardTable, PanelPlace, type Place, SidePanel, tables } from "./panel.tsx";
import { Shell } from "./shell.ts";
import type { Held, Hold } from "./steer.tsx";
import { Panel, Tabs } from "./ui/layout.tsx";
import { State } from "./ui/state.tsx";
import type { Row } from "./ui/types.ts";
import { useSize } from "./ui/use-size.ts";

/** Asks without moving the reader. */
export type Fetch = (arc: string, key: string, args?: Record<string, unknown>, source?: string) => Promise<Shown>;
/** What a page holds: set by the press that led to it, or kept in its address. */
export type Start = {
	readonly held: Held;
	readonly called: Readonly<Record<string, string>>;
	/** The open tab. */
	readonly tab?: string | undefined;
	/** How the reader arranged its cards (arrange.ts). */
	readonly cards?: string | undefined;
};
type Around = {
	readonly fetch: Fetch;
	readonly go: Go;
	readonly open: (shown: Shown, name: string) => void;
	/** Shows where each tile's answer comes from. */
	readonly dev: boolean;
	readonly doing: Doing | undefined;
	/** Goes up when a run or a reply changes: what shows them asks again. */
	readonly beat: number;
	/** Told what the page holds now, so that a reload or a step back finds it as it was left. */
	readonly kept?: ((now: Start) => void) | undefined;
};

type PageProps = {
	readonly page: Page;
	readonly start?: Start | undefined;
	/** What stands beside the page's name, in a desk that says the name of every page. */
	readonly head?: ReactNode;
	/** The page in its address. What a team saves for it is kept under this. */
	readonly base?: string | undefined;
} & Around;
/** The strip and the panel at the right, the least that is left for the cards, and what is a phone. */
const [SIDE, LEAST, PHONE, ROOMY] = [338, 720, 760, 1140];
export function PageView({ page, start, kept, head, base, ...around }: PageProps) {
	const [held, setHeld] = useState<Held>(start?.held ?? {});
	const [called, setCalled] = useState<Readonly<Record<string, string>>>(start?.called ?? {});
	const hold: Hold = (values, names = {}) => {
		setHeld((was) => ({ ...was, ...values }));
		setCalled((was) => ({ ...was, ...names }));
	};
	const [own, ...tabs] = partsOf(page);
	const first = Math.max(
		0,
		tabs.findIndex(({ tab }) => tab !== undefined && tab.id === start?.tab),
	);
	const [at, setAt] = useState(first);
	// A tab is drawn when it is first opened, and then kept as the reader left it.
	const [been, setBeen] = useState<readonly number[]>([first]);
	// The first tab is where a page opens anyway, so only another is worth keeping.
	const tab = at > 0 ? tabs[at]?.tab?.id : undefined;
	const [cards, setCards] = useState(() => readCards(start?.cards));
	const opened = useRef(false);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `kept` is a new function per render; what is held is what counts
	useEffect(() => {
		if (opened.current) kept?.({ held, called, tab, cards: writeCards(cards) });
		opened.current = true;
	}, [held, called, tab, cards]);
	const turnTo = (id: string) => {
		const to = tabs.findIndex(({ tab }) => tab?.id === id);
		if (to < 0) return;
		setAt(to);
		setBeen((was) => (was.includes(to) ? was : [...was, to]));
	};
	const notes = useNotes(
		tabs.map(({ tab }) => tab?.note),
		around.fetch,
		around.beat,
	);
	const turned = [own, ...tabs].flatMap(({ tiles }) => turnedBy(tiles));
	const problems = pageProblems(page);
	const said = problems.filter((p) => p.tile === undefined);
	const wrong = said.length > 0 && <State error={said.map((p) => p.problem).join("; ")} />;
	// What the page is about is in its title: said on each tile again it would only be noise.
	const about = [...String(page.title).matchAll(/\$(\w+)/g)].map(([, name]) => name!);
	const labels = labelsOf(page);
	const title = titleOf(page, held, called);
	const look = { problems, labels, about, held, called, hold, turned, turnTo, ...around };
	// In the whole window the settings stand beside the cards, unless the page's layout has a place for them.
	const sight = tabs[at] ? [own, tabs[at]] : [own];
	const settings = !page.full
		? undefined
		: sight
				.flatMap(({ tiles, from }) => tiles.map((tile, i) => ({ tile, at: from + i })))
				.find(
					({ tile, at }) =>
						tile &&
						tile.area === undefined &&
						!problems.some((p) => p.tile === undefined || p.tile === at) &&
						specOf(tile).beside,
				);
	const sided = page.full && said.length === 0 && (settings !== undefined || page.arrange === true);
	const host = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	const [headAt, setHead] = useState<HTMLElement | null>(null);
	const [wants, want] = useWants();
	const [picked, pick] = useState<number>();
	const shell = useContext(Shell);
	const asks = wants ?? (width >= ROOMY ? ALL : "");
	// A page without settings opens its panel only for who was arranging cards.
	const open = !sided ? "" : settings ? asks : asks === CARDS ? CARDS : "";
	const state = !sided ? "none" : open ? "open" : "strip";
	// biome-ignore lint/correctness/useExhaustiveDependencies: `shell` is new whenever the frame changes; what is open is what counts
	useLayoutEffect(() => {
		shell?.panel(state);
		return () => shell?.panel("none");
	}, [state]);
	const narrow = width > 0 && width <= PHONE;
	const shownOpen = shell?.yields || (picked === undefined && !open) ? undefined : open || ALL;
	const parts = sight.map((part) => arranged(part, cards, settings?.at));
	const turn = (to: string | undefined) => {
		if (to === undefined) pick(undefined);
		else shell?.asked();
		want(to ?? "");
	};
	const place: Place = {
		page: base,
		parts: parts.filter((some) => some.length > 0),
		arrange: (part, next) => {
			const which = sight.filter((_, i) => parts[i]!.length > 0)[part]!;
			setCards(withPart(which, cards, next));
		},
		restore: cards.length > 0 ? () => setCards([]) : undefined,
		picked,
		pick,
		// By hand, as pointing at a setting should not draw the page again.
		light: (names) => {
			for (const card of host.current?.querySelectorAll<HTMLElement>("[data-arc-asks]") ?? [])
				card.toggleAttribute(
					"data-lit",
					names.some((name) => card.dataset.arcAsks!.split(" ").includes(name)),
				);
		},
		head: headAt,
		open: shownOpen,
		turn,
		over: width > 0 && width - SIDE < LEAST,
		narrow,
		fetch: around.fetch,
		held,
	};
	/** While the panel is open, a press on a card, and on nothing in it that does something, is about that card. */
	const press = (event: MouseEvent, at: number) => {
		if (!shownOpen || narrow || getSelection()?.isCollapsed === false) return;
		const on = event.target as Element;
		if (on.closest("button, a, input, select, textarea, label, summary, [role=button], [role=tab], .ag-root-wrapper"))
			return;
		if (getComputedStyle(on).cursor === "pointer") return;
		pick(picked === at ? undefined : at);
	};
	const shows = (part: Part) => ({
		cards: arranged(part, cards, settings?.at),
		loose: isArranged(part, cards),
		...(sided && { picked: shownOpen ? picked : undefined, press }),
	});
	// A page that is one drawing without a frame says itself what it is.
	const itself = tabs.length === 0 && own.tiles.length === 1 && own.tiles[0]?.bare === true;
	if (tabs.length === 0 && !sided && !(page.full && (about.length > 0 || (head !== undefined && !itself))))
		return (
			<PartView part={own} shown full={page.full} {...look} data-arc-page>
				{wrong}
			</PartView>
		);
	const body = (
		<div className={page.full ? `${css.desk} ${css.fills}` : css.desk} data-arc-page>
			{page.full && (
				<header className={css.named}>
					<h1 className={css.title}>{title}</h1>
					{head}
					{sided && <span ref={setHead} />}
					{page.note && <p className={css.quiet}>{page.note}</p>}
				</header>
			)}
			{wrong}
			{tabs.length > 0 && (
				<Tabs
					label={title}
					tabs={tabs.map(({ tab }, i) => ({
						id: tab?.id ?? String(i),
						label: String(tab?.title ?? "?"),
						note: notes[i],
					}))}
					value={tabs[at]?.tab?.id ?? String(at)}
					onChange={turnTo}
				/>
			)}
			{own.tiles.length > 0 && (
				<PartView part={own} shown full={tabs.length === 0 && page.full} {...shows(own)} {...look} />
			)}
			{tabs.map(
				(part, i) =>
					been.includes(i) && (
						<PartView
							key={part.tab?.id ?? i}
							part={part}
							shown={i === at}
							full={page.full}
							{...shows(part)}
							{...look}
							data-arc-tab={part.tab?.id}
						/>
					),
			)}
		</div>
	);
	if (!page.full) return body;
	return (
		<div ref={host} className={css.sided} data-narrow={narrow || undefined}>
			{body}
			{sided && (
				<PanelPlace.Provider value={place}>
					{settings ? (
						<TileView key={settings.at} tile={settings.tile} shown beside {...look} />
					) : (
						<SidePanel label={title} rows={[]} sets={{}} held={held} hold={hold} place={place} />
					)}
				</PanelPlace.Provider>
			)}
		</div>
	);
}
/** How much is in each tab: as the page says it, or as a key answers. One that isn't there yet, or never comes, is empty. */
function useNotes(
	notes: readonly (TabNote | undefined)[],
	fetch: Fetch,
	beat: number,
): readonly (string | undefined)[] {
	const asked = JSON.stringify(notes);
	const [got, setGot] = useState<Readonly<Record<number, string>>>({});
	// biome-ignore lint/correctness/useExhaustiveDependencies: `fetch` is a new function per render; what is asked is what counts
	useEffect(() => {
		let live = true;
		notes.forEach((note, i) => {
			if (typeof note !== "object") return;
			fetch(note.arc, note.key, note.args).then(
				({ value }) => live && typeof value === "string" && setGot((was) => ({ ...was, [i]: value })),
				() => undefined, // the tab is there without it, and `check` says why
			);
		});
		return () => {
			live = false;
		};
	}, [asked, beat]);
	return notes.map((note, i) => (typeof note === "object" ? (got[i] ?? "") : note));
}
const KEPT = "arc.desk.panel";
/** What the reader left the panel open on, for every page. Empty is closed, and nothing is a reader who never said. */
function useWants() {
	const [wants, set] = useState<string | undefined>(() => {
		try {
			return localStorage.getItem(KEPT) ?? undefined;
		} catch {
			return undefined;
		}
	});
	return [
		wants,
		(next: string) => {
			set(next);
			try {
				localStorage.setItem(KEPT, next);
			} catch {
				// A browser that keeps nothing: it is as it was at the next page.
			}
		},
	] as const;
}

type PartProps = {
	readonly part: Part;
	/** Whether it is the open one. */
	readonly shown: boolean;
	readonly full?: boolean | undefined;
	/** Its tiles as the reader arranged them. As they are written if left out. */
	readonly cards?: readonly Card[];
	/** The reader arranged them, so they have no layout any more. */
	readonly loose?: boolean;
	/** The card the panel is about. */
	readonly picked?: number | undefined;
	readonly press?: (event: MouseEvent, at: number) => void;
	readonly problems: ReturnType<typeof pageProblems>;
	readonly children?: ReactNode;
	readonly "data-arc-page"?: boolean;
	readonly "data-arc-tab"?: string | undefined;
} & Omit<TileProps, "tile" | "shown" | "beside" | "table">;

/** Tiles in their places: a page without tabs, what stays above the tabs, or one tab. */
function PartView({ part, shown, full, cards, loose, picked, press, problems, children, ...rest }: PartProps) {
	const { "data-arc-page": page, "data-arc-tab": tab, ...look } = rest;
	const layout = loose ? undefined : part.layout;
	return (
		<div
			className={[css.page, full && css.full, layout && problems.length === 0 && css.laid].filter(Boolean).join(" ")}
			style={
				layout &&
				({
					"--columns": layout.columns,
					"--rows": layout.rows ? rowsOf(layout.rows) : "none",
					...(layout.gap !== undefined && { "--gap": `${layout.gap}px` }),
					"--areas": layout.areas.map((row) => JSON.stringify(row)).join(" "),
				} as CSSProperties)
			}
			hidden={!shown}
			{...(page && { "data-arc-page": true })}
			{...(tab !== undefined && { "data-arc-tab": tab, role: "tabpanel", "aria-label": part.tab?.title })}
		>
			{children}
			{(cards ?? arranged(part, [])).map(({ tile, at, hidden, wide = tile?.wide, table }) => {
				if (hidden) return null;
				const wrong = problems.filter((p) => p.tile === at).map((p) => p.problem);
				const title = String(tile?.title ?? "?");
				return (
					// biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: a short way to a card's settings. The panel's list of cards has a button for each
					<div
						key={`${at}:${title}`}
						className={wide ? css.wide : css.half}
						{...placed(layout, tile?.area)}
						data-arc-tile={title}
						data-arc-asks={(tile && asksWith(tile).join(" ")) || undefined}
						data-picked={picked === at || undefined}
						onClick={press && ((event) => press(event, at))}
						data-arc-room={wrong.length > 0 || table ? "free" : room(tile)}
					>
						{wrong.length > 0 ? (
							<Panel title={title}>
								<State error={wrong.join("; ")} />
							</Panel>
						) : (
							<TileView tile={tile} shown={shown} table={table && tables(tile)} {...look} />
						)}
					</div>
				);
			})}
		</div>
	);
}

/** A page inside of a page: its tiles steer and are steered by all that the page around it holds. */
function Inner({ page, around }: { readonly page: Page; readonly around: TileProps }) {
	// All but the tile it stands in: its own would be drawn as that one, without end.
	const { tile: _, turned, ...look } = around;
	const [part, ...tabs] = partsOf(page);
	const problems = pageProblems({ ...page, takes: [...(page.takes ?? []), ...Object.keys(look.held)] });
	const wrong = [
		...problems.filter((p) => p.tile === undefined).map((p) => p.problem),
		...(tabs.length > 0 ? ["tabs: a page inside of another has none"] : []),
	];
	if (wrong.length > 0) return <State error={wrong.join("; ")} />;
	return (
		<PartView
			part={part}
			{...look}
			problems={problems}
			labels={{ ...look.labels, ...labelsOf(page) }}
			turned={[...turned, ...turnedBy(part.tiles)]}
		/>
	);
}
/** What levers and settings hold is how something is worked out, not a part of the whole that is left. */
const turnedBy = (tiles: readonly Tile[]) =>
	tiles.flatMap((tile) => (tile && specOf(tile)?.turned === "worked" ? Object.keys(tile.sets ?? {}) : []));

type TileProps = {
	readonly tile: Tile;
	/** False in a tab that isn't open. It asks nothing until it is. */
	readonly shown: boolean;
	/** In the panel at the right, not among the tiles. */
	readonly beside?: boolean | undefined;
	/** The rows of a drawing, instead of the drawing. */
	readonly table?: boolean | undefined;
	readonly held: Held;
	readonly called: Readonly<Record<string, string>>;
	readonly hold: Hold;
	readonly turned: readonly string[];
	/** What each name is called. */
	readonly labels: Readonly<Record<string, string>>;
	/** The names in the page's title. */
	readonly about: readonly string[];
	/** Opens a tab. */
	readonly turnTo: (tab: string) => void;
} & Around;

function TileView(props: TileProps) {
	const { tile, shown: seen, held, called, hold, turned, labels, about, turnTo } = props;
	const { fetch, go, open, dev, doing, beat, beside, table } = props;
	const spec = specOf(tile);
	const { t } = useMessages(messages);
	const [got, setGot] = useState<{ readonly shown?: Shown; readonly error?: string }>({});
	const [again, setAgain] = useState(0);
	const [pressed, setPressed] = useState<string>();
	const args = JSON.stringify(filled(tile, held));
	// What steers this tile now, so that a filtered list never passes for the whole.
	const by = Object.entries(tile.ask?.args ?? {}).flatMap(([name, v]) => {
		const set = (JSON.parse(args) as Held)[name];
		const from = typeof v === "string" && v.startsWith("$") ? v.slice(1) : undefined;
		if (from === undefined || set === null || called[from] === "" || turned.includes(from) || about.includes(from))
			return [];
		return [`${labels[from] ?? spoken(from)}: ${called[from] ?? String(set)}`];
	});
	// A run says itself what it is about.
	const note = [tile.note, !spec.tells && by.length > 0 && [...new Set(by)].join(", ")].filter(Boolean).join(" · ");
	/** A button asks when it is pressed. */
	const waits = spec.waits === true;
	const asked = JSON.stringify([tile.ask, args, again]);
	const question = `${asked} ${tile.live || tile.ask?.arc === "work" ? beat : 0}`;
	/** All that is asked but what the settings say. */
	const apart = JSON.stringify([
		tile.ask,
		Object.entries(JSON.parse(args) as Held).filter(([name]) => {
			const said = tile.ask?.args?.[name];
			return !(typeof said === "string" && said.startsWith("$") && turned.includes(said.slice(1)));
		}),
		again,
	]);
	const answeredApart = useRef<string>(undefined);
	const answeredFor = useRef<string>(undefined);
	const answered = useRef<string>(undefined);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `fetch` is a new function per render; what is asked is what counts
	useEffect(() => {
		// Back in a tab that was left, with nothing else to ask: the answer is still here.
		if (!tile.ask || waits || !seen || answered.current === question) return;
		let live = true;
		// The same question once more, because something changed: the last answer stays until the next is here.
		// So does a page inside, or what the reader is turning in it would be gone under their hand.
		// Another setting: the figures of before stay, dimmed, so that the reader sees what it did to them.
		if (answeredFor.current !== asked && !spec.stays)
			setGot((was) => (answeredApart.current === apart && was.shown && !was.error ? was : {}));
		fetch(tile.ask.arc, tile.ask.key, JSON.parse(args)).then(
			(shown) => {
				const fine = shown.status === "ok" || shown.status === "empty";
				if (!live) return;
				answered.current = question;
				answeredFor.current = asked;
				answeredApart.current = apart;
				setGot(fine ? { shown } : { shown, error: shown.error ?? `${shown.arc} ${shown.key}: ${shown.status}` });
			},
			(problem: unknown) => live && setGot({ error: problem instanceof Error ? problem.message : String(problem) }),
		);
		return () => {
			live = false;
		};
	}, [question, seen]);
	const { shown } = got;
	const stale = shown !== undefined && !got.error && answeredFor.current !== asked && !spec.stays;
	const loading = tile.ask !== undefined && !waits && !shown && !got.error;
	const value: unknown = waits ? null : tile.ask ? shown?.value : tile.data;
	const error = got.error ?? (loading ? undefined : fits(tile, value).join("; ") || undefined);
	const { sets, opens, opensPage } = tile;
	// While it asks again it stays as tall as it was, so that nothing moves under the reader.
	const box = useRef<HTMLDivElement>(null);
	const tall = useRef(0);
	useLayoutEffect(() => {
		if (!loading && seen && box.current) tall.current = box.current.offsetHeight;
	});
	// Pressed elsewhere since: this tile marks what the page holds, where that is one of its rows and no other.
	const holds = sets && Object.keys(sets).some((name) => held[name] !== null && held[name] !== undefined);
	const same = (row: Row) =>
		// A row may set a name to nothing: then it is the one held only while nothing is held there.
		Object.entries(sets ?? {}).every(([name, column]) => (held[name] ?? null) === (row[column] ?? null));
	const rows = holds && !error && !loading ? (pressable(tile, value) as readonly Row[]) : [];
	const mine = rows.find((row) => String(row.id) === pressed);
	const others = rows.filter((row) => row.id !== undefined && same(row));
	const selected = !holds
		? undefined
		: pressed !== undefined && (!mine || same(mine))
			? pressed
			: others.length === 1
				? String(others[0]!.id)
				: undefined;
	const goTo = (page: string, start?: Start) => {
		const { arc, key } = pageAt(page);
		go(arc, key, undefined, start);
	};
	const onOpen = (rows: readonly Row[]) => {
		const next = (id: string) => shown?.next[id]?.[0];
		if (!sets && !opens && !opensPage && !rows.some((row) => next(String(row.id)))) return undefined;
		return (id: string) => {
			const row = rows.find((r) => String(r.id) === id);
			if (!row) return;
			if (!sets && opens) return turnTo(opens);
			if (!sets && opensPage) return goTo(opensPage);
			if (!sets) {
				const key = next(id);
				if (key) go(id, key, String(row.name ?? row.title ?? row.label ?? id));
				return;
			}
			// What opens a tab or a page always goes there with the row: it is never a way to let go of it.
			const off = selected === id && !opens && !opensPage;
			setPressed(off ? undefined : id);
			const set = Object.entries(sets);
			const values = Object.fromEntries(set.map(([name, column]) => [name, off ? null : row[column]]));
			const names = Object.fromEntries(set.map(([name, column]) => [name, calledBy(tile, row, column)]));
			hold(values, names);
			if (opens) turnTo(opens);
			if (opensPage) goTo(opensPage, { held: values, called: names });
		};
	};
	const columns = linksOf(tile);
	/** A name in a column opens the page of what it names. */
	const links =
		columns.length === 0
			? undefined
			: (column: string, id: string) => {
					const to = columns.find((one) => one.column === column)?.opens;
					const row = (pressable(tile, value) as readonly Row[]).find((r, i) => String(r.id ?? i) === id);
					if (!to || !row) return;
					const set = Object.entries(to.sets);
					// The page is called after the name that was pressed.
					const names = set.map(([name], i) => [name, i === 0 ? String(row[column]) : String(row[set[i]![1]])]);
					goTo(to.page, {
						held: Object.fromEntries(set.map(([name, from]) => [name, row[from] ?? null])),
						called: Object.fromEntries(names),
					});
				};
	/** What was answered is gone from the list, so it no longer steers. */
	const release = (id: string) => {
		if (sets && selected === id) {
			setPressed(undefined);
			hold(Object.fromEntries(Object.keys(sets).map((name) => [name, null])));
		}
	};
	const source = dev && shown && (
		<Button
			hierarchy="tertiary"
			density="compact"
			title={shown.receipt}
			data-arc-source={shown.receipt}
			onClick={() => open(shown, tile.title)}
		>
			{t("source")}
		</Button>
	);
	const drawn = (
		<div
			ref={box}
			className={css[table ? "free" : room(tile)]}
			data-stale={stale || undefined}
			aria-busy={stale || undefined}
			style={
				{
					"--limit": `${SIZES[tile.size ?? usual(tile)]}px`,
					...(loading && tall.current > 0 && { minBlockSize: `${tall.current}px` }),
				} as CSSProperties
			}
		>
			{error || loading ? (
				<State loading={loading} error={error} onRetry={tile.ask && (() => setAgain(again + 1))} />
			) : tile.empty !== undefined && nothing(tile, value) ? (
				<State empty={tile.empty} />
			) : table ? (
				<CardTable tile={tile} rows={value as readonly Row[]} />
			) : (
				<Drawn
					tile={tile}
					value={value}
					selected={selected}
					opens={onOpen}
					links={links}
					doing={doing}
					ask={fetch}
					release={release}
					held={held}
					hold={hold}
					inner={(page, independent, tab, view) =>
						independent ? (
							<PageView
								page={independent === "active" ? page : { ...page, full: false }}
								start={view?.start ?? { held: {}, called: {}, tab }}
								kept={view?.kept}
								fetch={view?.fetch ?? fetch}
								go={go}
								open={open}
								dev={dev}
								doing={independent === "active" && !view?.scoped ? doing : undefined}
								beat={beat}
							/>
						) : (
							<Inner around={props} page={page} />
						)
					}
					press={{
						ask: () => fetch(tile.ask!.arc, tile.ask!.key, JSON.parse(args)),
						question: JSON.stringify([tile.ask?.arc, tile.ask?.key, pressing(tile, JSON.parse(args))]),
						leave: opensPage ? () => goTo(opensPage) : undefined,
					}}
				/>
			)}
		</div>
	);
	const whole = titleLeads(tile);
	if (beside)
		return (
			<section className={css.beside} aria-label={tile.title} data-wrong={error ? true : undefined}>
				{drawn}
			</section>
		);
	if (tile.bare)
		return (
			<section className={css.bare} aria-label={tile.title}>
				{source}
				{drawn}
			</section>
		);
	return (
		<Panel
			title={tile.title}
			help={tile.help}
			{...(note && { note })}
			{...(whole && { onTitle: () => goTo(whole) })}
			actions={source}
		>
			{drawn}
		</Panel>
	);
}

/** What a button is about: without what its own answer sets, and what nobody said. */
const pressing = ({ ask, sets = {} }: Tile, args: Held) =>
	Object.entries(args).filter(([name, value]) => {
		const from = ask?.args?.[name];
		return value !== null && !(typeof from === "string" && from.startsWith("$") && from.slice(1) in sets);
	});

const SIZES = { short: 280, tall: 380, high: 540 };
const roomOf = (tile: Tile) => specOf(tile).room?.((tile.options ?? {}) as never);
/** How a tile gets its height: a drawing has the one it is given, a chat has it at most, the rest what they need. */
function room(tile: Tile): "drawn" | "held" | "free" {
	const said = roomOf(tile);
	return said === "held" ? "held" : said === undefined || said === "listed" ? "free" : "drawn";
}
type Layout = NonNullable<Part["layout"]>;
/** The heights of the rows an area lies in. */
const heightsOf = ({ rows = "", areas }: Layout, area: string) => {
	const heights = rows.split(/\s+(?![^(]*\))/);
	return areas.flatMap((row, i) => (row.split(/\s+/).includes(area) ? [heights[i] || "auto"] : []));
};
/** Rows of a set height are that at least: what needs more makes its row taller, and then the page scrolls. */
const rowsOf = (rows: string) =>
	rows.replace(/(?<![\w(.-])(\d[\d.]*(?:px|r?em|vh|%))(?![^(]*\))/g, "minmax(min-content, $1)");
/** A tile's place in a layout, with the height it has at least. */
function placed(layout: Layout | undefined, area: string | undefined) {
	if (!layout || area === undefined) return {};
	const heights = heightsOf(layout, area);
	const [set] = heights.length === 1 ? (/^\d[\d.]*(?:px|r?em|vh)$/.exec(heights[0]!) ?? []) : [];
	return {
		style: { "--area": area, ...(set && { "--least": set }) } as CSSProperties,
		"data-arc-auto": heights.every((height) => height === "auto") || undefined,
	};
}
/** The size of a tile that names none. What has more than a plot in it takes more. */
function usual(tile: Tile): keyof typeof SIZES {
	const said = roomOf(tile);
	return said === "short" || said === "tall" ? said : "high";
}
