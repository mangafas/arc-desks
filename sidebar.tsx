import { Button } from "@earendil-works/elanor-react";
import { PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Share, SheetFrame, useMessages, useSheet, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import css from "./board.module.css";
import { messages } from "./messages.ts";
import type { Fetch, Start } from "./page.tsx";

export type Asked = { readonly arc: string; readonly key: string };
export type Item = {
	/** A page, or `<arc>/<key>` for an answer that is one, such as `kit/world`. */
	readonly page: string;
	readonly title: string;
	/** Pages that are opened from this one: its name stays marked on them. */
	readonly under?: readonly string[];
	/** Answers with a number, said beside the name. */
	readonly count?: Asked;
	/** Its picture, by its name in `kit/icons.json`. With areas only, as all that follows. */
	readonly icon?: string;
	/** Answers with the things under this page (`Found`). Its name folds open to list them. */
	readonly lists?: Asked;
	readonly warm?: boolean;
};
export type Group = { readonly title?: string; readonly items: readonly Item[] };
export type Area = {
	readonly title: string;
	/** Green and cream, for the pages in front of the work. Without it a page is grey and blue. */
	readonly warm?: boolean;
	/** Answers with how many are open here. Above zero there is a dot beside the name. */
	readonly open?: Asked;
	readonly items?: readonly Item[];
	readonly groups?: readonly Group[];
};
/** What `sidebar.json` says (the key `sidebar`): a world's pages by the names people know, in groups or in areas. */
export type Sides = {
	readonly title: string;
	/** Always light, however the reader's computer is set. */
	readonly light?: boolean;
	/** Takes `words`, null before any are typed, and answers with what they find (`Found`). */
	readonly search?: Asked;
	readonly groups?: readonly Group[];
	/** Two levels: the areas in a bar above, and the open one's pages at the left. */
	readonly areas?: readonly Area[];
	/** What the data is, at the foot of the sidebar: words, or what answers with them. */
	readonly foot?: string | Asked;
	/** A film in front of the desk: the name of an `.html` file. */
	readonly intro?: string;
};
export const groupsOf = (area: Area): readonly Group[] => area.groups ?? [{ items: area.items ?? [] }];
export const itemsOf = (said: Sides): readonly Item[] =>
	(said.groups ?? (said.areas ?? []).flatMap(groupsOf)).flatMap(({ items }) => items);

/** A thing that can be opened by its name: the page it has, and what that page takes. */
export type Found = {
	readonly id: string;
	readonly name: string;
	readonly kind?: string | null;
	readonly note?: string | null;
	readonly page: string;
	readonly sets?: Readonly<Record<string, unknown>>;
};
export type Opens = (page: string, title: string, start?: Start) => void;
export const problemOf = (problem: unknown) => (problem instanceof Error ? problem.message : String(problem));

export function SideBar(props: {
	readonly said: Sides;
	readonly at: string | undefined;
	readonly fetch: Fetch;
	/** Goes up when a run or a reply changes. */
	readonly beat: number;
	readonly onOpen: Opens;
}) {
	const { said, at, fetch, beat, onOpen } = props;
	return (
		<nav className={css.side} aria-label={said.title} data-arc-side>
			<h1>{said.title}</h1>
			{said.search && <Search by={said.search} fetch={fetch} onOpen={onOpen} />}
			{(said.groups ?? []).map((group, i) => (
				<section key={group.title ?? i} aria-label={group.title}>
					{group.title && <h2>{group.title}</h2>}
					<ul>
						{group.items.map(({ page, title, under = [], count }) => (
							<li key={page}>
								<button
									type="button"
									aria-current={
										page === at ? "page" : at !== undefined && under.includes(at) ? "true" : undefined
									}
									data-arc-side-page={page}
									onClick={() => onOpen(page, title)}
								>
									{title}
									{count && <Count by={count} fetch={fetch} when={`${beat} ${at}`} />}
								</button>
							</li>
						))}
					</ul>
				</section>
			))}
			<ShareDesk />
		</nav>
	);
}

const INFO = ["info"] as const;
const SHEET = "share";

/** Where the desk is: the whole of this Roam, by its own id. */
export function useDeskPlace(): WorkspaceId | undefined {
	const hold = useWorkspace(PI_WORKSPACE, INFO);
	return hold.kind === "ready" ? hold.held.data.info.workspace : undefined;
}

/** A number that is asked for, or why there is none. Asked again when `when` changes. */
export function useCount(by: Asked | undefined, fetch: Fetch, when: string) {
	const [got, setGot] = useState<{ readonly count?: number; readonly error?: string }>({});
	// biome-ignore lint/correctness/useExhaustiveDependencies: `fetch` is a new function per render; `when` is when it may have changed
	useEffect(() => {
		if (!by) return;
		let live = true;
		fetch(by.arc, by.key).then(
			({ value, error }) =>
				live &&
				setGot(
					typeof value === "number" ? { count: value } : { error: error ?? `${by.arc} ${by.key}: not a number` },
				),
			(problem: unknown) => live && setGot({ error: problemOf(problem) }),
		);
		return () => {
			live = false;
		};
	}, [when]);
	return got;
}
/** A number beside a page's name. Asked again when a run or a reply changes, and when another page opens. */
export function Count(props: { readonly by: Asked; readonly fetch: Fetch; readonly when: string }) {
	const got = useCount(props.by, props.fetch, props.when);
	if (got.error) return <span title={got.error}>!</span>;
	return got.count === undefined ? null : <span>{got.count}</span>;
}

/** What opening a found thing sets on its page. */
export function startOf({ name, sets = {} }: Found): Start | undefined {
	const names = Object.keys(sets);
	return names.length > 0 ? { held: sets, called: Object.fromEntries(names.map((one) => [one, name])) } : undefined;
}

/** Finds a thing by its name from any page. What it finds stands over the page, also before a word is typed. */
function Search({ by, fetch, onOpen }: { readonly by: Asked; readonly fetch: Fetch; readonly onOpen: Opens }) {
	const [open, setOpen] = useState(false);
	const [words, setWords] = useState("");
	const [got, setGot] = useState<{ readonly found?: readonly Found[]; readonly error?: string }>({});
	const box = useRef<HTMLElement>(null);
	const field = useRef<HTMLInputElement>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `fetch` is a new function per render; the words are what is asked
	useEffect(() => {
		if (!open) return;
		let live = true;
		const ask = () =>
			fetch(by.arc, by.key, { words: words.trim() || null }).then(
				({ value, error }) =>
					live && setGot(error ? { error } : { found: (value ?? []) as unknown as readonly Found[] }),
				(problem: unknown) => live && setGot({ error: problemOf(problem) }),
			);
		const timer = setTimeout(ask, words ? 200 : 0);
		return () => {
			live = false;
			clearTimeout(timer);
		};
	}, [open, words]);
	const go = (one: Found) => {
		setOpen(false);
		setWords("");
		onOpen(one.page, one.name, startOf(one));
	};
	const { found = [], error } = got;
	const at = box.current?.getBoundingClientRect();
	return (
		<search
			ref={box}
			className={css.search}
			data-arc-search
			onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
			onKeyDown={(event) => {
				if (event.key !== "Escape") return;
				// Back to the box, which opens the list, so it is closed after.
				if (event.target !== field.current) field.current?.focus();
				setOpen(false);
			}}
		>
			<label>
				Search
				<input
					ref={field}
					type="search"
					value={words}
					onFocus={() => setOpen(true)}
					onChange={(event) => {
						setOpen(true);
						setWords(event.currentTarget.value);
					}}
					onKeyDown={(event) => event.key === "Enter" && got.found?.[0] && go(got.found[0])}
				/>
			</label>
			{open && (got.found || error) && (
				// On top of everything, so that neither the bar nor the page cuts it off.
				<div
					ref={(list) => list?.showPopover()}
					popover="manual"
					className={css.found}
					tabIndex={-1}
					style={{ insetInlineStart: `${at?.left ?? 0}px`, insetBlockStart: `${(at?.bottom ?? 0) + 4}px` }}
				>
					{error && <p role="alert">{error}</p>}
					{!error && found.length === 0 && <p>Nothing found</p>}
					{[...Map.groupBy(found, (one) => one.kind ?? "")].map(([kind, some]) => (
						<section key={kind} aria-label={kind || undefined}>
							{kind && <h2>{kind}</h2>}
							{some.map((one) => (
								<button key={one.id} type="button" onClick={() => go(one)}>
									{one.name}
									{one.note && <small>{one.note}</small>}
								</button>
							))}
						</section>
					))}
				</div>
			)}
		</search>
	);
}

/** Roam's own Share for a desk: who is on it, their roles, and links that invite. None for who may not. */
export function useShareDesk(workspace: WorkspaceId = PI_WORKSPACE) {
	const { t } = useMessages(messages);
	const sheet = useSheet();
	const hold = useWorkspace(workspace, INFO);
	const name = workspace === PI_WORKSPACE ? SHEET : "share-room";
	if (hold.kind !== "ready" || !hold.held.data.info.present || !hold.held.can.share) return undefined;
	return {
		open: () => sheet.open(name),
		sheet: sheet.isOpen(name) && (
			<SheetFrame onClose={sheet.close} title={t("shareDesk")}>
				<Share inSheet workspace={hold.held.data.info.workspace} />
			</SheetFrame>
		),
	};
}
export function ShareDesk({ workspace }: { workspace?: WorkspaceId }) {
	const { t } = useMessages(messages);
	const share = useShareDesk(workspace);
	if (!share) return null;
	return (
		<div className={css.share}>
			<Button hierarchy="secondary" density="compact" data-arc-share onClick={share.open}>
				{t("share")}
			</Button>
			{share.sheet}
		</div>
	);
}
