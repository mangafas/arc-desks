// The frame of a desk with areas (`areas` in sidebar.json): the areas in a bar above, the open one's pages at the left, the
// page in the middle, and the agent beside it. The board says what is open; this only leads there.
import {
	type KeyboardEvent,
	type ReactNode,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { addressOf, baseOf, placeOf } from "./address.ts";
import css from "./areas.module.css";
import { Beside } from "./beside.tsx";
import type { Room } from "./contract.ts";
import type { Doing } from "./doing.tsx";
import type { Fetch, Start } from "./page.tsx";
import { type PanelState, Shell, type Subject } from "./shell.ts";
import {
	type Area,
	type Asked,
	Count,
	type Found,
	groupsOf,
	type Item,
	itemsOf,
	problemOf,
	type Sides,
	startOf,
	useCount,
	useShareDesk,
} from "./sidebar.tsx";
import { Icon } from "./ui/icon.tsx";
import { useSize } from "./ui/use-size.ts";

const [WIDE, RAIL, LEAST_SIDE, MOST_SIDE, AGENT, LEAST_PAGE, PHONE] = [248, 56, 200, 340, 380, 720, 760];
/** The strip of a page's settings, and the panel beside it (panel.tsx). */
const [STRIP, PANEL] = [78, 260];
const BUILDER = "kit.builder/example";

/** One thing with a page of its own, such as one plant: its name and the address of its page. */
export type Thing = { readonly name: string; readonly address: string };
type Nav = {
	readonly width: number;
	readonly shut: boolean;
	readonly folds: Readonly<Record<string, boolean>>;
	readonly pins: readonly Thing[];
	readonly recent: readonly Thing[];
	/** The address each area was left at. */
	readonly last: Readonly<Record<string, string>>;
};
const KEPT = "arc.desk.nav";
const EMPTY: Nav = { width: WIDE, shut: false, folds: {}, pins: [], recent: [], last: {} };
/** How this reader left the sidebar. Their browser keeps it, and what it can't read it starts anew. */
export function useNav() {
	const [nav, set] = useState<Nav>(() => {
		try {
			const kept = JSON.parse(localStorage.getItem(KEPT) ?? "{}") as Partial<Nav>;
			return Array.isArray(kept.pins ?? []) && Array.isArray(kept.recent ?? []) ? { ...EMPTY, ...kept } : EMPTY;
		} catch {
			return EMPTY;
		}
	});
	const change = (next: (now: Nav) => Partial<Nav>) =>
		set((now) => {
			const then = { ...now, ...next(now) };
			try {
				localStorage.setItem(KEPT, JSON.stringify(then));
			} catch {} // private windows keep nothing, and need nothing kept
			return then;
		});
	return { nav, change };
}
export type NavState = ReturnType<typeof useNav>;

const pagesOf = (item: Item) => [item.page, ...(item.under ?? [])];
const baseAt = (address: string) => baseOf(placeOf(address));
/** The area a page is in, by its own name or as one that is opened from there. */
export const areaOf = (said: Sides, base: string | undefined): Area | undefined =>
	said.areas?.find((area) =>
		groupsOf(area).some(({ items }) => items.some((item) => base !== undefined && pagesOf(item).includes(base))),
	);
const itemOf = (said: Sides, base: string | undefined) =>
	itemsOf(said).find((item) => base !== undefined && pagesOf(item).includes(base));
const command = /Mac|iP/.test(globalThis.navigator?.platform ?? "") ? "⌘" : "Ctrl ";

type FrameProps = {
	readonly said: Sides;
	/** What is open: its page, its whole address, and the thing it is about. */
	readonly base: string | undefined;
	readonly at: string | undefined;
	readonly thing: Thing | undefined;
	readonly subject: Subject | undefined;
	readonly state: NavState;
	readonly fetch: Fetch;
	readonly rooms: (() => Promise<readonly Room[]>) | undefined;
	readonly doing: Doing | undefined;
	readonly beat: number;
	/** The desk builder is part of this world. */
	readonly builds: boolean;
	/** Plays the film in front of the desk once more, if it has one and this reader came by an address. */
	readonly film: (() => void) | undefined;
	/** Set while the desk comes up from behind the film. */
	readonly rising: boolean;
	readonly go: (address: string, name?: string) => void;
	readonly children: ReactNode;
};
export function AreasFrame(props: FrameProps) {
	const { said, base, at, thing, state, fetch, rooms, doing, beat, builds, film, rising, go, children } = props;
	const { nav, change } = state;
	const host = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	const [told, tell] = useState<Subject>();
	const [calls, turn] = useState(false);
	const [panel, setPanel] = useState<PanelState>("none");
	/** Which of the two was asked for last. */
	const [last, favour] = useState<"agent" | "panel">("agent");
	const [question, asks] = useState<string>();
	const [finding, find] = useState(false);
	const [drawer, slide] = useState(false);
	/** Opened by hand while the agent is there and there is not room for both. */
	const [insists, insist] = useState(false);
	const share = useShareDesk();
	// A page in no area, such as one that was left out of `under`, stays in the area it was opened from.
	const was = useRef<Area>(undefined);
	const own = areaOf(said, base);
	if (own) was.current = own;
	const area = own ?? (base === BUILDER ? undefined : was.current);
	const items = area ? groupsOf(area).flatMap((group) => group.items) : [];
	const warm = itemOf(said, base)?.warm ?? area?.warm ?? base === BUILDER;
	const subject = told ?? props.subject;
	const phone = width > 0 && width <= PHONE;
	const sided = !phone && (items.length > 1 || items.some((item) => item.lists));
	// Where there isn't room for the agent and the settings, the one that was asked for last is there. The other comes back.
	const crowded = calls && panel === "open" && width - (sided ? RAIL : 0) - STRIP - PANEL - AGENT < LEAST_PAGE;
	const yields = crowded && last === "agent";
	const agent = calls && !(crowded && last === "panel");
	const shell = useMemo(() => ({ tell, panel: setPanel, asked: () => favour("panel"), yields }), [yields]);
	const opened = panel === "open" && !yields;
	const taken = (agent ? AGENT : 0) + (panel === "none" ? 0 : STRIP) + (opened ? PANEL : 0);
	const tight = (agent || opened) && width - nav.width - taken < LEAST_PAGE;
	const shut = nav.shut ? !insists : tight && !insists;
	const beside = sided ? (shut ? RAIL : nav.width) : 0;
	/** No room for the page and the agent: it lies over the page, which keeps its width. */
	const over = agent && width - beside - taken < LEAST_PAGE;
	const flip = (open = !agent) => {
		turn(open);
		if (open) favour("agent");
		insist(false);
		if (!open) asks(undefined);
	};
	const fold = () => {
		if (tight || insists) insist(shut);
		if (!tight) change(() => ({ shut: !shut }));
	};
	/** An area opens where it was left. The open one goes back to its first page. */
	const toArea = (to: Area) => {
		const pages = groupsOf(to).flatMap((group) => group.items);
		const last = nav.last[to.title];
		const here = last !== undefined && pages.some((item) => pagesOf(item).includes(baseAt(last)));
		go(to !== area && here ? last : pages[0]!.page);
	};
	const goTo = (address: string, name?: string) => {
		slide(false);
		go(address, name);
	};
	// Roam has commands of its own on some of these. Inside a desk they are the desk's.
	useEffect(() => {
		const pressed = (event: globalThis.KeyboardEvent) => {
			if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
			// Something else is on top, such as the film or a sheet.
			if (document.querySelector("dialog:modal:not([data-arc-find])")) return;
			const does = {
				k: () => find((open) => !open),
				j: () => {
					find(false);
					flip();
				},
				b: () => sided && fold(),
			};
			const act = does[event.key.toLowerCase() as keyof typeof does];
			if (!act) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			act();
		};
		window.addEventListener("keydown", pressed, true);
		return () => window.removeEventListener("keydown", pressed, true);
	});
	const when = `${beat} ${base}`;
	const areas = said.areas ?? [];
	const pages = area && (
		<Pages area={area} {...{ base, at, thing, state, fetch, when }} shut={shut && !phone} go={goTo} known={said} />
	);
	return (
		<Shell.Provider value={shell}>
			<div ref={host} className={css.desk} data-arc-areas data-phone={phone || undefined}>
				<header className={css.top}>
					{phone && (
						<button type="button" className={css.plain} aria-label="Menu" onClick={() => slide(true)}>
							<Icon name="menu" />
						</button>
					)}
					<Desks {...{ said, fetch, rooms, builds }} open={subject?.desk} at={at} go={goTo} share={share?.open} />
					{!phone && !told?.desk && (
						<AreaBar areas={areas} open={area} when={when} fetch={fetch} onOpen={toArea} />
					)}
					<div className={css.tools}>
						<button type="button" className={css.find} aria-label="Search" onClick={() => find(true)}>
							<Icon name="search" />
							<span>Search</span>
							<kbd>{command}K</kbd>
						</button>
						<button
							type="button"
							className={css.ask}
							aria-pressed={agent}
							title={`${command}J`}
							onClick={() => flip()}
							data-arc-agent-button
						>
							{agent ? "Close agent" : "Open agent"}
						</button>
					</div>
				</header>
				<div className={css.cols}>
					{sided && area && (
						<nav
							className={css.side}
							aria-label={`${area.title} pages`}
							data-arc-side
							data-shut={shut || undefined}
							data-warm={warm || undefined}
							style={{ inlineSize: beside }}
						>
							<header>
								<span>{area.title}</span>
								<button
									type="button"
									className={css.plain}
									aria-label={shut ? "Open sidebar" : "Close sidebar"}
									title={`${shut ? "Open" : "Close"} sidebar, ${command}B`}
									aria-expanded={!shut}
									onClick={fold}
								>
									<Icon name="sidebar" />
								</button>
							</header>
							{pages}
							{said.foot && <Foot by={said.foot} fetch={fetch} when={when} />}
							{!shut && <Grip width={nav.width} onWidth={(next) => change(() => ({ width: next }))} />}
						</nav>
					)}
					<div
						className={css.sheet}
						data-work={warm ? undefined : true}
						data-sided={sided || undefined}
						data-rising={rising || undefined}
					>
						{children}
						{film && (
							<button type="button" className={css.again} onClick={film}>
								intro
							</button>
						)}
					</div>
					{agent && subject && (
						<aside className={css.beside} aria-label="Agent" data-over={over || undefined}>
							<Beside
								subject={subject}
								ask={subject.ask ?? fetch}
								doing={doing}
								beat={beat}
								question={question}
								taken={() => asks(undefined)}
							/>
						</aside>
					)}
				</div>
				{phone && drawer && (
					<Modal className={css.drawer} label="Menu" onClose={() => slide(false)}>
						{areas.map((one) => (
							<section key={one.title}>
								<button
									type="button"
									className={css.areaName}
									aria-current={one === area ? "true" : undefined}
									onClick={() => {
										slide(false);
										toArea(one);
									}}
								>
									{one.title}
								</button>
								{one === area && items.length > 1 && pages}
							</section>
						))}
						{said.foot && <Foot by={said.foot} fetch={fetch} when={when} />}
					</Modal>
				)}
				{finding && (
					<Find
						said={said}
						fetch={fetch}
						recent={nav.recent}
						go={(address, name) => {
							find(false);
							goTo(address, name);
						}}
						ask={
							// Whoever may not write to the agent is not offered to ask it here.
							doing && !subject?.room
								? (words) => {
										find(false);
										flip(true);
										asks(words || undefined);
									}
								: undefined
						}
						onClose={() => find(false)}
					/>
				)}
				{share?.sheet}
			</div>
		</Shell.Provider>
	);
}

/** On top of everything until it is closed: by Escape, or by a press beside it. */
function Modal(props: {
	readonly className: string | undefined;
	readonly label: string;
	readonly onClose: () => void;
	readonly children: ReactNode;
	readonly "data-arc-find"?: boolean;
}) {
	const { className, label, onClose, children, ...rest } = props;
	const box = useRef<HTMLDialogElement>(null);
	useEffect(() => box.current?.showModal(), []);
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: a press beside it closes it, and Escape does the same
		<dialog
			ref={box}
			className={className}
			aria-label={label}
			onCancel={(event) => {
				event.preventDefault();
				onClose();
			}}
			onClick={(event) => event.target === event.currentTarget && onClose()}
			{...rest}
		>
			{children}
		</dialog>
	);
}

type BarProps = {
	readonly areas: readonly Area[];
	readonly open: Area | undefined;
	readonly when: string;
	readonly fetch: Fetch;
	readonly onOpen: (area: Area) => void;
};
function AreaBar({ areas, open, when, fetch, onOpen }: BarProps) {
	const bar = useRef<HTMLElement>(null);
	const [line, draw] = useState<{ readonly left: number; readonly width: number }>();
	// The line slides under the open one. Measured after each render, as a count can widen a name.
	useLayoutEffect(() => {
		const on = bar.current?.querySelector<HTMLElement>("[aria-current]");
		const next = on ? { left: on.offsetLeft + 13, width: on.offsetWidth - 26 } : undefined;
		if (next?.left !== line?.left || next?.width !== line?.width) draw(next);
	});
	return (
		<nav ref={bar} className={css.areas} aria-label="Areas">
			{areas.map((area) => (
				<AreaButton key={area.title} {...{ area, when, fetch }} on={area === open} onOpen={() => onOpen(area)} />
			))}
			{line && <u style={{ insetInlineStart: line.left, inlineSize: line.width }} />}
		</nav>
	);
}
function AreaButton(props: {
	readonly area: Area;
	readonly on: boolean;
	readonly when: string;
	readonly fetch: Fetch;
	readonly onOpen: () => void;
}) {
	const { area, on, when, fetch, onOpen } = props;
	const { count = 0, error } = useCount(area.open, fetch, when);
	return (
		<button
			type="button"
			aria-current={on ? "true" : undefined}
			aria-label={count > 0 ? `${area.title}, ${count} open` : undefined}
			title={error ?? (count > 0 ? `${count} open` : undefined)}
			data-arc-area={area.title}
			onClick={onOpen}
		>
			{area.title}
			{(count > 0 || error) && <i aria-hidden="true">{error ? "!" : ""}</i>}
		</button>
	);
}

type PagesProps = {
	readonly area: Area;
	readonly known: Sides;
	readonly base: string | undefined;
	readonly at: string | undefined;
	readonly thing: Thing | undefined;
	readonly state: NavState;
	readonly fetch: Fetch;
	readonly when: string;
	readonly shut: boolean;
	readonly go: (address: string, name?: string) => void;
};
/** The pages of one area, then what this reader pinned and opened lately. */
function Pages({ area, known, base, at, thing, state, fetch, when, shut, go }: PagesProps) {
	const { nav, change } = state;
	const there = (one: Thing) => itemOf(known, baseAt(one.address)) !== undefined;
	const pins = nav.pins.filter(there);
	const recent = nav.recent
		.filter((one) => there(one) && !pins.some((pin) => pin.address === one.address))
		.slice(0, 5);
	const drop = (from: "pins" | "recent", gone: Thing) =>
		change((now) => ({ [from]: now[from].filter((one) => one.address !== gone.address) }));
	return (
		<div className={css.pages}>
			{groupsOf(area).map((group, i) => (
				<section key={group.title ?? i} aria-label={group.title}>
					{group.title && <h3>{group.title}</h3>}
					{group.items.map((item) => {
						const here = item.page === base && !thing;
						const inside = base !== undefined && pagesOf(item).includes(base);
						const open = item.lists !== undefined && !shut && (nav.folds[item.page] ?? inside);
						return (
							<div key={item.page}>
								<div
									className={css.row}
									data-on={here || (inside && !open) || undefined}
									data-in={inside || undefined}
								>
									<button
										type="button"
										aria-current={here ? "page" : inside ? "true" : undefined}
										aria-label={shut ? item.title : undefined}
										title={shut ? item.title : undefined}
										data-arc-side-page={item.page}
										onClick={() => go(item.page, item.title)}
									>
										<Icon name={item.icon ?? "page"} />
										<b>{item.title}</b>
										{item.count && <Count by={item.count} fetch={fetch} when={when} />}
									</button>
									{item.lists && !shut && (
										<button
											type="button"
											className={css.turn}
											aria-label={`What is in ${item.title}`}
											aria-expanded={open}
											onClick={() => change((now) => ({ folds: { ...now.folds, [item.page]: !open } }))}
										>
											<Icon name="next" />
										</button>
									)}
								</div>
								{open && <Under by={item.lists!} fetch={fetch} at={at} go={go} />}
							</div>
						);
					})}
				</section>
			))}
			{!shut &&
				([["pins", "Pinned", pins] as const, ["recent", "Recent", recent] as const] as const).map(
					([from, title, some]) =>
						some.length > 0 && (
							<section key={from} aria-label={title}>
								<h3>{title}</h3>
								{some.map((one) => (
									<div
										key={one.address}
										className={css.row}
										data-on={one.address === thing?.address || undefined}
									>
										<button type="button" onClick={() => go(one.address, one.name)}>
											<b>{one.name}</b>
										</button>
										<button
											type="button"
											className={css.gone}
											aria-label={`Remove ${one.name}`}
											onClick={() => drop(from, one)}
										>
											<Icon name="close" />
										</button>
									</div>
								))}
							</section>
						),
				)}
		</div>
	);
}

/** The things under a page's name, such as the measures of one topic. */
function Under(props: {
	readonly by: Asked;
	readonly fetch: Fetch;
	readonly at: string | undefined;
	readonly go: (address: string, name?: string) => void;
}) {
	const { by, fetch, at, go } = props;
	const [got, setGot] = useState<{ readonly found?: readonly Found[]; readonly error?: string }>({});
	// biome-ignore lint/correctness/useExhaustiveDependencies: `fetch` is a new function per render; the list is asked for when it is opened
	useEffect(() => {
		let live = true;
		fetch(by.arc, by.key).then(
			({ value, error }) =>
				live && setGot(error ? { error } : { found: (value ?? []) as unknown as readonly Found[] }),
			(problem: unknown) => live && setGot({ error: problemOf(problem) }),
		);
		return () => {
			live = false;
		};
	}, [by.arc, by.key]);
	const open = at === undefined ? undefined : placeOf(at);
	return (
		<div className={css.under}>
			{got.error && <p role="alert">{got.error}</p>}
			{got.found?.map((one) => {
				const start = startOf(one);
				const on =
					open !== undefined &&
					baseOf(open) === one.page &&
					Object.entries(one.sets ?? {}).every(([name, value]) => open.start?.held[name] === value);
				return (
					<div key={one.id} className={css.row} data-on={on || undefined}>
						<button
							type="button"
							aria-current={on ? "page" : undefined}
							onClick={() => go(addressOf(placeOf(one.page), start), one.name)}
						>
							<b>{one.name}</b>
						</button>
					</div>
				);
			})}
		</div>
	);
}

/** What the data is and of when. */
function Foot({ by, fetch, when }: { readonly by: string | Asked; readonly fetch: Fetch; readonly when: string }) {
	const [text, setText] = useState(typeof by === "string" ? by : "");
	// biome-ignore lint/correctness/useExhaustiveDependencies: `fetch` is a new function per render; `when` is when it may have changed
	useEffect(() => {
		if (typeof by === "string") return;
		let live = true;
		fetch(by.arc, by.key).then(
			({ value, error }) => live && setText(error ?? String(value ?? "")),
			(problem: unknown) => live && setText(problemOf(problem)),
		);
		return () => {
			live = false;
		};
	}, [when]);
	return <footer>{text}</footer>;
}

/** The sidebar's edge. Two presses give it back its own width. */
function Grip({ width, onWidth }: { readonly width: number; readonly onWidth: (width: number) => void }) {
	const to = (next: number) => onWidth(Math.round(Math.min(MOST_SIDE, Math.max(LEAST_SIDE, next))));
	return (
		// biome-ignore lint/a11y/useSemanticElements: a divider that moves, which `hr` is not
		<div
			role="separator"
			aria-label="Sidebar width"
			aria-orientation="vertical"
			aria-valuenow={width}
			aria-valuemin={LEAST_SIDE}
			aria-valuemax={MOST_SIDE}
			tabIndex={0}
			className={css.grip}
			onDoubleClick={() => to(WIDE)}
			onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
			onPointerMove={(event) => {
				if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
				to(event.clientX - event.currentTarget.parentElement!.getBoundingClientRect().left);
			}}
			onKeyDown={({ key }) => {
				if (key === "ArrowLeft") to(width - 16);
				if (key === "ArrowRight") to(width + 16);
			}}
		/>
	);
}

type SavedDesk = { readonly id: string; readonly name: string; readonly room?: string };
type DesksProps = {
	readonly said: Sides;
	readonly at: string | undefined;
	/** The name of the saved desk that is open. */
	readonly open: string | undefined;
	readonly fetch: Fetch;
	readonly rooms: FrameProps["rooms"];
	readonly builds: boolean;
	readonly go: (address: string, name?: string) => void;
	readonly share: (() => void) | undefined;
};
/** The desk's name. Pressed, it lists the other desks here: this one, those people saved, and a new one. */
function Desks({ said, at, open, fetch, rooms, builds, go, share }: DesksProps) {
	const id = useId();
	const list = useRef<HTMLDivElement>(null);
	const [saved, setSaved] = useState<readonly SavedDesk[]>([]);
	const [error, fail] = useState("");
	const load = async () => {
		if (!builds) return;
		try {
			const { value, error } = await fetch("kit", "desks");
			if (error) throw new Error(error);
			setSaved([...((await rooms?.()) ?? []), ...(value as unknown as { desks: SavedDesk[] }).desks]);
			fail("");
		} catch (problem) {
			fail(problemOf(problem));
		}
	};
	const pick = (act: () => void) => () => {
		list.current?.hidePopover();
		act();
	};
	const held = at === undefined ? undefined : placeOf(at).start?.held;
	return (
		<>
			<button type="button" className={css.name} popoverTarget={id} data-arc-desks>
				<span>{open ?? said.title}</span>
				<Icon name="down" />
			</button>
			<div
				ref={list}
				id={id}
				popover="auto"
				className={css.desks}
				onToggle={(event) => event.newState === "open" && void load()}
			>
				<button
					type="button"
					aria-current={open === undefined ? "true" : undefined}
					onClick={pick(() => go(itemsOf(said)[0]!.page))}
				>
					{said.title}
				</button>
				{saved.map((desk) => (
					<button
						key={desk.room ?? desk.id}
						type="button"
						aria-current={held?.desk === desk.id && (held?.room ?? undefined) === desk.room ? "true" : undefined}
						onClick={pick(() =>
							go(
								addressOf(placeOf(BUILDER), {
									held: { desk: desk.id, page: 0, ...(desk.room && { room: desk.room }) },
									called: {},
								}),
								desk.name,
							),
						)}
					>
						{desk.name}
						{desk.room && <Icon name="lock" />}
					</button>
				))}
				{error && <p role="alert">{error}</p>}
				{(builds || share) && <hr />}
				{builds && (
					<button type="button" onClick={pick(() => go(BUILDER))}>
						New desk
					</button>
				)}
				{share && (
					<button type="button" onClick={pick(share)}>
						Share
					</button>
				)}
			</div>
		</>
	);
}

type Hit = {
	readonly id: string;
	readonly kind: string;
	readonly name: string;
	readonly note?: string;
	act: () => void;
};
const QUESTION =
	/\?\s*$|^(why|what|when|where|who|which|how|is|are|was|were|do|does|did|can|could|should|show|compare|explain)\s+\S/i;
/** Every page and thing by its name, and the agent for what has none. */
function Find(props: {
	readonly said: Sides;
	readonly fetch: Fetch;
	readonly recent: readonly Thing[];
	readonly go: (address: string, name?: string) => void;
	/** Opens the agent, with these words asked if there are any. */
	readonly ask: ((words: string) => void) | undefined;
	readonly onClose: () => void;
}) {
	const { said, fetch, recent, go, ask, onClose } = props;
	const [words, setWords] = useState("");
	const [got, setGot] = useState<{ words: string | undefined; found: readonly Found[]; error?: string }>({
		words: said.search ? undefined : "",
		found: [],
	});
	const [at, move] = useState(0);
	const field = useRef<HTMLInputElement>(null);
	const list = useRef<HTMLDivElement>(null);
	const id = useId();
	const typed = words.trim();
	/** Enter was pressed before the answer to these words was here. */
	const hurry = useRef(false);
	const ready = !said.search || got.words === typed;
	useEffect(() => field.current?.focus(), []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `fetch` is a new function per render; the words are what is asked
	useEffect(() => {
		const by = said.search;
		if (!by) return;
		let live = true;
		const ask = () =>
			fetch(by.arc, by.key, { words: typed || null }).then(
				({ value, error }) =>
					live &&
					setGot({ words: typed, found: (value ?? []) as unknown as readonly Found[], ...(error && { error }) }),
				(problem: unknown) => live && setGot({ words: typed, found: [], error: problemOf(problem) }),
			);
		const timer = setTimeout(ask, typed ? 150 : 0);
		return () => {
			live = false;
			clearTimeout(timer);
		};
	}, [typed]);
	const low = typed.toLowerCase();
	const pages = (said.areas ?? []).flatMap((area) =>
		groupsOf(area).flatMap(({ items }) =>
			items
				.filter(({ title }) => `${title} ${low ? area.title : ""}`.toLowerCase().includes(low))
				.map(
					({ page, title }): Hit => ({
						id: `page ${page}`,
						kind: "Pages",
						name: title,
						...(area.title !== title && { note: area.title }),
						act: () => go(page, title),
					}),
				),
		),
	);
	const lately = low
		? []
		: recent.slice(0, 5).map(
				({ name, address }): Hit => ({
					id: `recent ${address}`,
					kind: "Recent",
					name,
					act: () => go(address, name),
				}),
			);
	const things = got.found.map(
		(one): Hit => ({
			id: `thing ${one.kind ?? ""} ${one.id}`,
			kind: one.kind ?? "Things",
			name: one.name,
			...(one.note && { note: one.note }),
			act: () => go(addressOf(placeOf(one.page), startOf(one)), one.name),
		}),
	);
	const names = [...lately, ...pages, ...things];
	const agent: Hit | undefined = ask && {
		id: "agent",
		kind: "Agent",
		name: typed ? `Ask agent: ${typed}` : "Open agent",
		act: () => ask(typed),
	};
	const first = typed !== "" && (QUESTION.test(typed) || (ready && names.length === 0));
	const hits = !agent ? names : first ? [agent, ...names] : [...names, agent];
	const on = Math.min(at, hits.length - 1);
	// biome-ignore lint/correctness/useExhaustiveDependencies: goes when the answer it waited for is here
	useEffect(() => {
		if (!hurry.current || !ready) return;
		hurry.current = false;
		hits[on]?.act();
	}, [ready]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: the chosen row stays in sight
	useEffect(() => {
		list.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
	}, [on, hits.length]);
	const press = (event: KeyboardEvent) => {
		const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
		if (step && hits.length > 0) {
			event.preventDefault();
			move((on + step + hits.length) % hits.length);
		}
		if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
		event.preventDefault();
		if (ready || QUESTION.test(typed)) hits[on]?.act();
		else hurry.current = true;
	};
	return (
		<Modal className={css.finder} label="Search" onClose={onClose} data-arc-find>
			<input
				ref={field}
				type="search"
				role="combobox"
				aria-label="Search"
				aria-expanded="true"
				aria-controls={id}
				aria-activedescendant={hits[on] && `${id}-${on}`}
				autoComplete="off"
				value={words}
				onChange={(event) => {
					setWords(event.currentTarget.value);
					move(0);
				}}
				onKeyDown={press}
			/>
			<div ref={list} id={id} role="listbox" aria-label="Found">
				{got.error && <p role="alert">{got.error}</p>}
				{ready && hits.length === 0 && <p>Nothing found</p>}
				{[...Map.groupBy(hits.entries(), ([, hit]) => hit.kind)].map(([kind, some]) => (
					// biome-ignore lint/a11y/useSemanticElements: a group of choices in a list, which `fieldset` is not
					<div key={kind} role="group" aria-label={kind}>
						{kind !== "Agent" && <h3>{kind}</h3>}
						{some.map(([i, hit]) => (
							<button
								key={hit.id}
								id={`${id}-${i}`}
								type="button"
								role="option"
								tabIndex={-1}
								aria-selected={i === on}
								onPointerMove={() => i !== on && move(i)}
								onClick={hit.act}
							>
								<span>{hit.name}</span>
								{hit.note && <small>{hit.note}</small>}
							</button>
						))}
					</div>
				))}
			</div>
		</Modal>
	);
}

/** Beside the name of a thing's page: keeps it in the sidebar. */
export function PinThing({ thing, state }: { readonly thing: Thing; readonly state: NavState }) {
	const { nav, change } = state;
	const pinned = nav.pins.some((one) => one.address === thing.address);
	return (
		<button
			type="button"
			className={css.pin}
			aria-pressed={pinned}
			aria-label="Pin"
			title={pinned ? "Unpin" : "Pin"}
			onClick={() =>
				change(({ pins }) => ({
					pins: pinned ? pins.filter((one) => one.address !== thing.address) : [...pins, thing],
				}))
			}
		>
			<Icon name="pin" />
		</button>
	);
}

/** What the agent is told of the open page. */
export function subjectOf(name: string, address: string, tab: string | undefined, start: Start | undefined): Subject {
	const looking = [
		...(tab ? [tab] : []),
		...Object.entries(start?.held ?? {})
			.filter(([, value]) => value !== null && value !== undefined && value !== "")
			.map(
				([key, value]) =>
					`${key}: ${start?.called[key] || (typeof value === "string" ? value : JSON.stringify(value))}`,
			),
	];
	return {
		about: "desk",
		name,
		looking,
		context: `Open on the desk: ${[`the page ${name} (${address})`, ...looking].join(" · ")}`,
	};
}
