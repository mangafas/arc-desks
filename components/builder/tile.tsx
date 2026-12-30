import { BACKGROUND_CONTEXT, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { useWorkspace } from "@earendil-works/pi-roam/v1/web";
import type { Static } from "@earendil-works/pi-schema";
import { useContext, useEffect, useState } from "react";
import { Beside } from "../../beside.tsx";
import { BoardAccess } from "../../board.tsx";
import type { Room } from "../../contract.ts";
import { type Ask, ChatModel } from "../../doing.tsx";
import type { Page } from "../../kit/specs.ts";
import type { Start } from "../../page.tsx";
import { Shell, type Subject } from "../../shell.ts";
import { ShareDesk } from "../../sidebar.tsx";
import { Icon } from "../../ui/icon.tsx";
import { Split } from "../../ui/layout.tsx";
import { drawing, type Handed } from "../tile.ts";
import css from "./builder.module.css";
import { Editor } from "./editor.tsx";
import { DeskHome } from "./home.tsx";
import { type Catalogue, LibraryPanel, type Release, reference } from "./library.tsx";
import { Menu } from "./menu.tsx";
import { type Draft, SharedView } from "./shared.tsx";
import spec from "./spec.ts";

type Library = Static<typeof spec.data>;
type Entry = Library["desks"][number];
type Desk = Entry & { pages: Page[]; history: Entry[] };
const empty: Start = { held: {}, called: {} };
const INFO = ["info"] as const;
/** Said to the agent with the first message. */
const NEW = "For data or a calculation no key here has, ask kit.scripts for kitGuide.";
/** How this reader last left the agent beside a desk. It opens there by itself where there is room for both. */
const BESIDE = "arc.desk.agent";
function beside(): { open: boolean; share: number } {
	const own = { open: window.innerWidth >= 1200, share: 0.3 };
	try {
		return { ...own, ...JSON.parse(localStorage.getItem(BESIDE) ?? "{}") };
	} catch {
		return own;
	}
}
function remember(now: { open?: boolean; share?: number }) {
	try {
		localStorage.setItem(BESIDE, JSON.stringify({ ...JSON.parse(localStorage.getItem(BESIDE) ?? "{}"), ...now }));
	} catch {} // private windows keep nothing, and need nothing kept
}
type Props = Pick<Handed, "ask" | "inner" | "doing" | "held" | "hold"> & { value: Library };
export default drawing(spec, (props) => <Builder {...props} />);

function Builder({ value, ask: world, inner, doing, held, hold }: Props) {
	const board = useContext(BoardAccess);
	/** The frame around a desk with areas. It has the way back and the agent, so none of them are here twice. */
	const shell = useContext(Shell);
	const access = board?.can.read;
	const [rooms, setRooms] = useState<Room[]>([]);
	const [room, enter] = useState<WorkspaceId>();
	const [model, setModel] = useState<ModelChoice>();
	const [starts, setStarts] = useState<ModelChoice | null>(null);
	const [privateDesk, restrict] = useState(false);
	/** Whether the agent is beside a desk, and beside the home: there only when asked for. */
	const [chat, toggle] = useState(() => beside().open);
	const [asking, askHere] = useState(false);
	const [share, resize] = useState(() => beside().share);
	const [sharing, offer] = useState(false);
	const [view, keep] = useState<Start>(empty);
	const [visit, reset] = useState(0);
	const workspace = useWorkspace(room, INFO);
	const can = workspace.kind === "ready" ? workspace.held.can : undefined;
	const editable = room ? !!can?.rename : !!board?.can.write;
	const present = room ? !!can?.request || editable : editable;
	const ask: Ask = (arc, key, args, source) => {
		if (!room) return world(arc, key, args, source);
		if (!access) return Promise.reject(new Error("This board is unavailable"));
		return access.ask(
			{ arc, key, room, ...(args && { args }), ...(source !== undefined && { source }) },
			BACKGROUND_CONTEXT,
		);
	};

	const [library, setLibrary] = useState(value);
	const [desk, open] = useState<Desk>();
	const [draft, edit] = useState<Draft>();
	const [preview, show] = useState(false);
	const [history, browse] = useState(false);
	const [old, inspect] = useState<Desk>();
	const [name, rename] = useState("");
	const [template, choose] = useState("");
	const [releases, list] = useState<Release[]>([]);
	const [catalogue, inspectLibrary] = useState<Catalogue>();
	const shared = releases.find((r) => r.item === template);
	const [busy, working] = useState(held.desk ? "Opening…" : "");
	const [error, fail] = useState("");
	const [at, select] = useState(Number(held.page) || 0);
	const [tab, turn] = useState<string>();
	const [invalid, block] = useState(false);
	async function run(label: string, fn: () => Promise<void>) {
		working(label);
		fail("");
		try {
			await fn();
		} catch (e) {
			fail(e instanceof Error ? e.message : String(e));
		} finally {
			working("");
		}
	}
	async function read<T>(key: string, args: Record<string, unknown>, arc = "kit"): Promise<T> {
		const result = await ask(arc, key, args);
		if (result.status !== "ok") throw new Error(result.error ?? result.status);
		return result.value as T;
	}
	function page(index: number) {
		if (index !== at && !draft && !history) keep(empty);
		select(index);
		turn(undefined);
		if (!draft && !history) hold({ page: index });
	}
	async function load(id: string, index = 0, target = room) {
		if (target && !access) throw new Error("This board is unavailable");
		const result =
			target && access
				? await access.ask({ room: target, arc: "kit", key: "desks", args: { id } }, BACKGROUND_CONTEXT)
				: await world("kit", "desks", { id });
		if (result.status !== "ok") throw new Error(result.error ?? result.status);
		const next = result.value as Desk;
		enter(target);
		keep(empty);
		reset((n) => n + 1);
		const selected = next.pages[index] ? index : 0;
		open(next);
		inspectLibrary(undefined);
		edit(undefined);
		show(false);
		browse(false);
		inspect(undefined);
		turn(undefined);
		select(selected);
		hold({ desk: id, page: selected, room: target ?? null });
		block(false);
	}
	// biome-ignore lint/correctness/useExhaustiveDependencies: the initial address is read once. Subsequent selections update it in load.
	useEffect(() => {
		access?.rooms({}, BACKGROUND_CONTEXT).then(setRooms, (e) => fail(String(e)));
		read<Catalogue>("library", {}).then(
			(c) => list(c.items),
			(e) => fail(String(e)),
		);
		if (typeof held.desk === "string")
			void run("Opening…", () => load(held.desk as string, at, held.room as WorkspaceId | undefined));
	}, []);
	const save = (args: Record<string, unknown>, index: number) =>
		run("Checking and saving…", async () => {
			if (privateDesk && !desk) {
				if (!access) throw new Error("This board is unavailable");
				const saved = await access.ask(
					{ arc: "kit", key: "saveDesk", args, private: true, ...(starts && { model: starts }) },
					BACKGROUND_CONTEXT,
				);
				if (saved.status !== "ok") throw new Error(saved.error ?? saved.status);
				await load((saved.value as Entry).id, index, saved.room);
				return;
			}
			const result = await read<Entry>("saveDesk", args);
			await load(result.id, index);
		});
	const create = () => {
		const stem = name
			.toLowerCase()
			.normalize("NFKD")
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "")
			.slice(0, 54);
		const base = /^[a-z]/.test(stem) ? stem : "desk";
		let id = base;
		for (let i = 2; library.desks.some((d) => d.id === id); i++) id = `${base}-${i}`;
		return save({ id, base: 0, name, ...(template && { template: shared ? reference(shared) : template }) }, 0);
	};
	const home = (refresh = false) =>
		run("Opening…", async () => {
			const result = await world("kit", "desks", {});
			if (result.status !== "ok") throw new Error(result.error ?? result.status);
			setLibrary(result.value as Library);
			const designs = await world("kit", "library", {});
			if (designs.status !== "ok") throw new Error(designs.error ?? designs.status);
			list((designs.value as Catalogue).items);
			inspectLibrary(undefined);
			if (access) setRooms(await access.rooms({}, BACKGROUND_CONTEXT));
			enter(undefined);
			open(undefined);
			browse(false);
			inspect(undefined);
			if (!refresh) {
				rename("");
				choose("");
			}
			hold({ desk: null, page: null, room: null });
		});
	const check = () =>
		run("Checking answers…", async () => {
			const checked = await read<Draft & { problems: string[] }>("desks", { draft });
			if (checked.problems.length) throw new Error(checked.problems.join("\n"));
			show(true);
		});
	const current = draft ?? old ?? desk;
	const content = current?.pages[at];
	const editing = !!draft && !preview;
	const inspectSources = async () => {
		if (!desk) return;
		const next = await read<Catalogue>("library", { id: desk.id, pages: desk.pages });
		inspectLibrary(next);
		list(next.items);
	};
	const compose = (item: string, version: number, upgrade: boolean) =>
		run("Loading design…", async () => {
			if (!desk) return;
			const result = await read<{ pages: Page[] }>("library", {
				item,
				version,
				...(upgrade && { pages: desk.pages }),
			});
			const pages = upgrade ? result.pages : [...desk.pages, ...result.pages];
			edit({ id: desk.id, base: desk.revision, name: desk.name, pages });
			select(upgrade ? at : desk.pages.length);
			turn(undefined);
			inspectLibrary(undefined);
		});
	const live = !draft && !history;
	const tabTitle = content?.tabs?.find((t) => t.id === view.tab)?.title ?? content?.tabs?.[0]?.title;
	const looking = desk
		? [
				content?.title ?? "an empty desk",
				...(tabTitle ? [tabTitle] : []),
				...Object.entries(view.held)
					.filter(([, v]) => v != null)
					.map(([k, v]) => `${k}: ${view.called[k] || v}`),
			]
		: [];
	const subject: Subject = desk
		? {
				about: `desk.${desk.id}`,
				name: desk.name,
				desk: desk.name,
				looking,
				context: `Desk: ${desk.id}, revision ${desk.revision}. Open on it: ${looking.join(" · ")}. ${NEW}`,
				room,
				ask,
			}
		: { about: "desk-builder", name: "Create a desk", looking, context: `Asked from the desk builder. ${NEW}`, ask };
	const said = JSON.stringify({ ...subject, ask: undefined });
	const tell = shell?.tell;
	// biome-ignore lint/correctness/useExhaustiveDependencies: told again when it says something else; `ask` is a new function per render
	useEffect(() => {
		tell?.(subject);
		return () => tell?.(undefined);
	}, [said, tell]);
	if (room && (workspace.kind !== "ready" || !workspace.held.data.info.present)) {
		return (
			<div>
				{workspace.kind === "loading" ? "Opening…" : "This desk is unavailable."}
				<button type="button" onClick={() => home()}>
					All desks
				</button>
			</div>
		);
	}
	if (!desk && busy === "Opening…" && held.desk) return <output className={css.builder}>{busy}</output>;
	const agent = <Beside subject={subject} ask={ask} doing={doing} beat={board?.beat ?? 0} />;
	const side = !shell && (desk ? live && chat : asking) ? agent : undefined;
	const flip = () => {
		if (!desk) return askHere(!asking);
		toggle(!chat);
		remember({ open: !chat });
	};
	const info = workspace.kind === "ready" ? workspace.held.data.info : undefined;
	const standing = [
		...(room
			? [
					info?.present && info.private ? "Private" : "Shared",
					can?.share ? "Admin" : editable ? "Editor" : present ? "Participant" : "Viewer",
				]
			: []),
		draft ? "Unsaved changes" : old ? `Viewing revision ${old.revision}` : `Revision ${desk?.revision}`,
	].join(" · ");
	return (
		<div className={css.builder} data-kit="builder" data-inside={shell ? true : undefined}>
			{busy && <output className={css.status}>{busy}</output>}
			{error && (
				<div role="alert" className={css.error}>
					{error}
				</div>
			)}
			<Split
				share={share}
				onShare={(next) => {
					resize(next);
					remember({ share: next });
				}}
				onClose={flip}
				side={side}
			>
				<fieldset disabled={!!busy} className={desk ? `${css.shell} ${css.screen}` : css.landing}>
					{!desk ? (
						<DeskHome
							desks={[...rooms, ...library.desks]}
							designs={library.designs}
							navigate={board?.navigate}
							open={(id, room) => run("Opening…", () => load(id, 0, room))}
							refresh={() => home(true)}
							agent={shell ? undefined : flip}
							{...{ name, rename, template, choose, privateDesk, restrict, create, releases, shared, asking }}
							model={
								privateDesk &&
								doing?.place && (
									<ChatModel place={doing.place} picked={model} onPick={setModel} told={setStarts} />
								)
							}
						/>
					) : (
						<>
							<header className={css.toolbar}>
								{!draft && !shell && (
									<button type="button" className={css.back} onClick={() => home()}>
										<Icon name="back" />
										<span>All desks</span>
									</button>
								)}
								<div className={css.name}>
									<h1>{current?.name}</h1>
									<small>{standing}</small>
								</div>
								{!editing && (current?.pages.length ?? 0) > 1 && (
									<nav aria-label="Desk pages">
										{current?.pages.map((p, i) => (
											<button
												key={`${i}-${p.title}`}
												type="button"
												aria-pressed={at === i}
												onClick={() => page(i)}
											>
												{p.title}
											</button>
										))}
									</nav>
								)}
								<div className={css.row}>
									{draft ? (
										<>
											<button
												type="button"
												onClick={() => {
													edit(undefined);
													show(false);
													block(false);
													fail("");
													select(Number(held.page) || 0);
													turn(undefined);
												}}
											>
												Discard changes
											</button>
											{preview ? (
												<button type="button" onClick={() => show(false)}>
													Back to editing
												</button>
											) : (
												<button type="button" disabled={invalid} onClick={check}>
													Preview
												</button>
											)}
											<button
												className={css.primary}
												type="button"
												disabled={invalid || !editable}
												onClick={() => save(draft, at)}
											>
												Save revision
											</button>
										</>
									) : history ? (
										<>
											<button
												type="button"
												onClick={() => {
													browse(false);
													inspect(undefined);
													select(Number(held.page) || 0);
													fail("");
												}}
											>
												Close history
											</button>
											{editable && old && old.revision !== desk.revision && (
												<button
													className={css.primary}
													type="button"
													onClick={() =>
														save({ id: desk.id, base: desk.revision, restore: old.revision }, at)
													}
												>
													Restore revision {old.revision}
												</button>
											)}
										</>
									) : (
										<>
											<Menu
												items={[
													present &&
														content && { icon: "eye", label: "Share view", act: () => offer(!sharing) },
													{
														icon: "kit",
														label: "World library",
														act: () =>
															catalogue
																? inspectLibrary(undefined)
																: void run("Opening library…", inspectSources),
													},
													{ icon: "history", label: "History", act: () => browse(true) },
													{
														icon: "refresh",
														label: "Refresh",
														act: () => void run("Refreshing…", () => load(desk.id, at)),
													},
												]}
											/>
											{room && <ShareDesk workspace={room} />}
											{editable && (
												<button
													type="button"
													onClick={() =>
														edit({ id: desk.id, name: desk.name, base: desk.revision, pages: desk.pages })
													}
												>
													<Icon name="edit" />
													<span>Edit desk</span>
												</button>
											)}
											{!shell && (
												<button type="button" aria-pressed={chat} onClick={flip}>
													{chat ? "Close agent" : "Open agent"}
												</button>
											)}
										</>
									)}
								</div>
							</header>
							{history && (
								<div className={css.row}>
									{desk.history.map((r) => (
										<button
											type="button"
											key={r.revision}
											title={new Date(r.at).toLocaleString()}
											aria-pressed={r.revision === (old ?? desk).revision}
											onClick={() =>
												run("Opening revision…", async () => {
													inspect(await read<Desk>("desks", { id: desk.id, revision: r.revision }));
													select(0);
												})
											}
										>
											Revision {r.revision}
										</button>
									))}
								</div>
							)}
							{live && catalogue && (
								<LibraryPanel
									catalogue={catalogue}
									pages={desk.pages}
									revision={desk.revision}
									at={at}
									compose={editable ? compose : undefined}
									publish={
										(room ? can?.share : editable)
											? (args) =>
													run("Updating library…", async () => {
														await read("publishDesk", { id: desk.id, ...args });
														await inspectSources();
													})
											: undefined
									}
								/>
							)}
							{editing && draft ? (
								<Editor
									name={draft.name}
									pages={draft.pages}
									change={(change) => {
										edit({ ...draft, ...change });
										fail("");
									}}
									at={at}
									page={page}
									tab={tab}
									turn={turn}
									designs={library.designs}
									releases={releases}
									imported={async (r) => (await read<{ pages: Page[] }>("library", reference(r))).pages[0]!}
									example={(id) => read<Page>("example", {}, id)}
									find={async (query, key) => {
										const result = await ask("home", "find", {
											view: "ids",
											query,
											limit: 20,
											...(key && { key }),
										});
										if (result.status === "empty") return [];
										if (result.status !== "ok") throw new Error(result.error ?? result.status);
										return (result.value as string[]).flatMap((arc) =>
											(result.next[arc] ?? [])
												.filter(
													(k) =>
														k !== "publishDesk" &&
														k !== "saveDesk" &&
														k !== "present" &&
														(!key || key === k),
												)
												.map((key) => ({ arc, key })),
										);
									}}
									run={run}
									block={block}
									invalid={invalid}
								/>
							) : (
								<>
									{live && (
										<SharedView
											key={room ?? desk.id}
											room={room}
											id={desk.id}
											revision={desk.revision}
											pages={desk.pages}
											page={at}
											view={view}
											ask={ask}
											editable={editable}
											present={present}
											sharing={sharing}
											done={() => offer(false)}
											refresh={() => run("Refreshing…", () => load(desk.id, at))}
											review={(next) => {
												edit(next);
												select(0);
												turn(undefined);
												show(true);
											}}
											join={(focus) => {
												page(focus.page);
												keep({ held: focus.held, called: focus.called, tab: focus.tab });
												reset((n) => n + 1);
											}}
										/>
									)}
									{content ? (
										<div
											className={css.canvas}
											key={`${(old ?? desk).revision}-${at}-${preview}-${visit}-${history}`}
										>
											{content.note && <p>{content.note}</p>}
											{inner({ ...content, full: false }, live ? "active" : true, tab, {
												start: live ? view : { ...empty, tab },
												kept: live ? keep : () => {},
												fetch: ask,
												scoped: !!room,
											})}
										</div>
									) : (
										<p>This desk has no pages.</p>
									)}
								</>
							)}
						</>
					)}
				</fieldset>
			</Split>
		</div>
	);
}
