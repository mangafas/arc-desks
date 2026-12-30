// A board: where the reader is in the Arc world, and the receipts pinned for everyone.
import { Button } from "@earendil-works/elanor-react";
import { BACKGROUND_CONTEXT } from "@earendil-works/pi-roam/v1";
import { ErrorLine, type ThingViewProps, useAction, useEvents, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useChrome } from "@earendil-works/pi-roam/v1/web/chrome";
import { createContext, type ReactNode, useEffect, useRef, useState } from "react";
import { addressOf, baseOf, HOME, placeOf } from "./address.ts";
import { Answer, type Go } from "./answer.tsx";
import { AreasFrame, areaOf, PinThing, subjectOf, useNav } from "./areas.tsx";
import css from "./board.module.css";
import type { BoardKind, Shown } from "./contract.ts";
import type { Doing } from "./doing.tsx";
import { entered as beenIn, Intro } from "./intro.tsx";
import { isPage, titleOf } from "./kit/fit.ts";
import type { Page } from "./kit/specs.ts";
import { messages } from "./messages.ts";
import { type Fetch, PageView, type Start } from "./page.tsx";
import { itemsOf, SideBar, type Sides, useDeskPlace } from "./sidebar.tsx";

export const READ = ["pins"] as const;
type BoardProps = {
	readonly held: ThingViewProps<typeof BoardKind, typeof READ>["held"];
	/** Where the address stands, for a board that has one (address.ts). */
	readonly address?: Address | undefined;
};
export type Address = {
	readonly now: string | undefined;
	readonly go: (to: string) => void;
	/** Without a step back to where it was. */
	readonly replace: (to: string) => void;
};

type Step = { readonly name: string; readonly shown: Shown; readonly start?: Start | undefined };

/** Roam's own bar goes while a page has the whole window. Until this says so there is none, so it never flashes. */
export function Around({ visible }: { readonly visible: boolean }) {
	useChrome(visible);
	return null;
}

/** A desk that is always light: its menus too, which hang from the document and not from the board. */
function useLight(light: boolean) {
	useEffect(() => {
		if (!light) return;
		const { dataset } = document.documentElement;
		const was = dataset.colorScheme;
		dataset.colorScheme = "light";
		return () => {
			if (was === undefined) delete dataset.colorScheme;
			else dataset.colorScheme = was;
		};
	}, [light]);
}

/** With an address and no page in it, it lands on the sidebar's first page, or on the first by name. */
export const BoardAccess = createContext<
	{ can: BoardProps["held"]["can"]; beat: number; navigate: Address["go"] | undefined } | undefined
>(undefined);
export function Board(props: BoardProps) {
	const [beat, setBeat] = useState(0);
	useEvents(props.held.can.read?.changed, () => setBeat((n) => n + 1));
	return (
		<BoardAccess.Provider value={{ can: props.held.can, beat, navigate: props.address?.go }}>
			<Contents {...props} beat={beat} />
		</BoardAccess.Provider>
	);
}
function Contents({ held, address, beat }: BoardProps & { beat: number }) {
	const { t } = useMessages(messages);
	const action = useAction(held);
	const [trail, setTrail] = useState<readonly Step[]>([]);
	const [metric, pickMetric] = useState<string>();
	const [dev, setDev] = useState(false);
	const [entered, setEntered] = useState(false);
	const [arrived, setArrived] = useState(false);
	const [hasCatalogue, setHasCatalogue] = useState(false);
	const [sides, setSides] = useState<Sides>();
	const [wrong, setWrong] = useState<string>();

	const state = useNav();
	/** The film in front of the desk, and the desk coming up from behind it. */
	const [film, play] = useState(false);
	const [rising, rise] = useState(false);

	const areas = sides?.areas;
	const light = sides?.light === true || areas !== undefined;
	useLight(light);
	const { read, write, work } = held.can;
	const { pins } = held.data;
	const now = address?.now;
	/** The address this board stands at, whoever wrote it last. */
	const stands = useRef<string>(undefined);

	const move = (shown: Shown, start?: Start) => {
		const to = addressOf(shown, start);
		if (!address || to === stands.current || !(to === HOME || isPage(shown.value))) return;
		stands.current = to;
		address.go(to);
	};
	const open = (shown: Shown, name: string, start?: Start) => {
		if (shown.arc !== HOME) move(shown, start);
		const step = { name, shown, start };
		// An arc already on the trail is gone back to; another is one step further.
		setTrail((now) => {
			const at = now.findIndex((s) => s.shown.arc === shown.arc);
			return [...(at < 0 ? now : now.slice(0, at)), step];
		});
	};
	const go = async (...[arc, key, name = arc, start]: Parameters<Go>) => {
		if (!read) return;
		const result = await action.run((ctx) => read.ask({ arc, key }, ctx));
		if (result.kind === "done") open(result.value, name, start);
	};
	/** What the open page holds now stays with it. */
	const kept = (start: Start) => {
		const here = trail.at(-1);
		if (!here) return;
		setTrail([...trail.slice(0, -1), { ...here, start }]);
		const to = addressOf(here.shown, start);
		if (!address || to === stands.current || !isPage(here.shown.value)) return;
		stands.current = to;
		address.replace(to);
	};
	/** The way in: the sidebar's first page, or the world's pages, or its desks where it has none. */
	const enter = async () => {
		const side = await action.run((ctx) => read!.ask({ arc: "kit", key: "sidebar" }, ctx));
		if (side.kind !== "done") return;
		const kit = side.value.next.kit?.includes("catalogue") === true;
		setHasCatalogue(kit);
		if (side.value.status === "error") setWrong(side.value.error ?? "sidebar.json");
		const said = side.value.value as unknown as Sides | null;
		if (said?.groups || said?.areas) {
			setSides(said);
			const [first] = itemsOf(said);
			// Only the desk's own address has it. One that names a page opens that page.
			if (said.intro && address && now === undefined && !beenIn()) play(true);
			if (address && now === undefined) address.replace(first!.page);
			if (!address) await go(...toArc(first!.page), first!.title);
			return;
		}
		for (const [key, name] of [["page", t("pages")] as const, ["desk", t("desks")] as const]) {
			const result = await action.run((ctx) => read!.ask({ arc: "home", key: "find", args: { key } }, ctx));
			if (result.kind !== "done") return;
			if (key === "desk" || result.value.status === "ok") {
				open(result.value, name);
				const [first] = key === "page" && Array.isArray(result.value.value) ? result.value.value : [];
				if (address && now === undefined) {
					if (typeof first === "string") address.replace(first);
					else if (kit && key === "desk") address.replace("kit.builder/example");
				}
				return;
			}
		}
	};
	const fetch: Fetch = (arc, key, args, source) =>
		read
			? read.ask({ arc, key, ...(args && { args }), ...(source !== undefined && { source }) }, BACKGROUND_CONTEXT)
			: Promise.reject(new Error("closed"));
	// biome-ignore lint/correctness/useExhaustiveDependencies: the way in, once, as soon as the reader may ask
	useEffect(() => {
		if (read && trail.length === 0) enter().then(() => setEntered(true));
	}, [read !== undefined]);
	/** What the sidebar calls a page, for one that is opened by its address. */
	const titled = (arc: string, key: string) =>
		(sides ? itemsOf(sides) : []).find((item) => item.page === baseOf({ arc, key }))?.title;
	const last = trail.at(-1);
	/** On the way to the page the address names. The desks behind it would take a click that is then lost. */
	const arriving = last?.shown.arc === HOME && !arrived && now !== undefined && now !== HOME;
	const here = arriving ? undefined : last;
	// biome-ignore lint/correctness/useExhaustiveDependencies: follows the address, which a page opened here has already
	useEffect(() => {
		if (!entered || now === undefined || now === stands.current) return;
		if (now === HOME && areas) return address?.replace(itemsOf(sides!)[0]!.page);
		if (now === HOME) {
			stands.current = now;
			return setTrail(trail.slice(0, 1));
		}
		const { arc, key, start } = placeOf(now);
		// As it would be written here, so that opening it is no step of its own.
		stands.current = addressOf({ arc, key }, start);
		go(arc, key, titled(arc, key), start).then(() => setArrived(true));
	}, [entered, now]);
	const place = useDeskPlace();
	const doing: Doing | undefined = work && {
		place,
		send: (input) => work.send(input, BACKGROUND_CONTEXT),
		stop: (run) => work.stop({ run }, BACKGROUND_CONTEXT),
		reply: (input) => work.reply(input, BACKGROUND_CONTEXT),
		unreply: (reply) => work.unreply({ reply }, BACKGROUND_CONTEXT),
	};
	const look = { go, fetch, open, metric, pickMetric, dev, doing, beat };
	const said: Page | undefined = here && isPage(here.shown.value) ? here.shown.value : undefined;
	// With areas around it, every page has the window.
	const page: Page | undefined = said && areas ? { ...said, full: true } : said;
	const stood = here && page ? addressOf(here.shown, here.start) : undefined;
	const { held: holds = {}, called: calls = {}, tab } = here?.start ?? {};
	const name = page && titleOf(page, holds, calls);
	const named = [...String(page?.title).matchAll(/\$(\w+)/g)].map(([, one]) => one!);
	/** `$plant` in a page's title says that it is about one plant. What else it holds is how that one is looked at. */
	const thing =
		here && page && named.length > 0 && named.every((one) => holds[one] !== undefined && holds[one] !== null)
			? {
					name: name!,
					address: addressOf(here.shown, {
						held: Object.fromEntries(Object.entries(holds).filter(([one]) => page.takes?.includes(one))),
						called: calls,
					}),
				}
			: undefined;
	// biome-ignore lint/correctness/useExhaustiveDependencies: another page or thing is open
	useEffect(() => {
		if (!areas || !here || !stood) return;
		const area = areaOf(sides!, baseOf(here.shown));
		state.change(({ last, recent }) => ({
			...(area && { last: { ...last, [area.title]: stood } }),
			...(thing && {
				recent: [thing, ...recent.filter((one) => one.address !== thing.address)].slice(0, 8),
			}),
		}));
	}, [stood, thing?.address, areas !== undefined]);
	const steps = trail.map(({ name, shown, start }, index) => (
		<Button
			key={shown.arc}
			hierarchy="tertiary"
			data-arc-step={shown.arc}
			aria-current={index === trail.length - 1 ? "page" : undefined}
			onClick={() => {
				setTrail(trail.slice(0, index + 1));
				move(shown, start);
			}}
		>
			{index > 0 ? `› ${name}` : name}
		</Button>
	));
	const tools = (
		<>
			<Button hierarchy="tertiary" data-arc-world onClick={() => go("kit", "world", t("arcs"))}>
				{t("arcs")}
			</Button>
			{hasCatalogue && here?.shown.arc !== "kit.builder" && (
				<Button hierarchy="tertiary" data-arc-builder onClick={() => go("kit.builder", "example", t("builder"))}>
					{t("builder")}
				</Button>
			)}
			{hasCatalogue && here?.shown.arc !== "kit.scripts" && (
				<Button hierarchy="tertiary" data-arc-scripts onClick={() => go("kit.scripts", "example", t("scripts"))}>
					{t("scripts")}
				</Button>
			)}
			{hasCatalogue && here?.shown.key !== "catalogue" && (
				<Button hierarchy="tertiary" data-arc-catalogue onClick={() => go("kit", "catalogue", t("kit"))}>
					{t("kit")}
				</Button>
			)}
		</>
	);
	const pin = write && here && here.shown.arc !== HOME && !pins.includes(here.shown.receipt) && (
		<Button data-arc-pin onClick={() => action.run((ctx) => write.pin({ receipt: here.shown.receipt }, ctx))}>
			{t("pin")}
		</Button>
	);
	const more = page && (
		<button
			type="button"
			className={css.switch}
			aria-pressed={dev}
			aria-label={t("dev")}
			title={t("dev")}
			data-arc-dev
			onClick={() => setDev(!dev)}
		>
			{"{ }"}
		</button>
	);
	const around = address && (here || action.error) && <Around visible={!page?.full || dev} />;
	const head = areas && (thing ? <PinThing thing={thing} state={state} /> : null);
	const whole = here && page?.full && (
		<div className={css.whole} data-arc-here={here.shown.arc}>
			{dev && (
				<div className={css.strip}>
					<nav className={css.trail}>{steps}</nav>
					<div className={css.keys}>
						{(here.shown.next[here.shown.arc] ?? []).map((key) => (
							<Button
								key={key}
								hierarchy="tertiary"
								data-arc-key={key}
								onClick={() => go(here.shown.arc, key, here.name)}
							>
								{key}
							</Button>
						))}
						{tools}
						{pin}
					</div>
				</div>
			)}
			<ErrorLine text={action.error ?? wrong} />
			<div className={css.view}>
				<PageView
					key={here.shown.receipt}
					page={page}
					start={here.start}
					{...look}
					kept={kept}
					head={head}
					base={baseOf(here.shown)}
				/>
			</div>
		</div>
	);
	const plain = !arriving && !whole && (
		<div className={css.board}>
			{(!sides || dev || !page) && (
				<nav className={css.trail}>
					{steps}
					{here && tools}
				</nav>
			)}
			<ErrorLine text={wrong} />
			<ErrorLine text={action.error} />
			<div className={page ? css.stack : css.columns}>
				<div className={css.stack} data-arc-here={here?.shown.arc}>
					{here && (
						<Answer
							key={here.shown.receipt}
							shown={here.shown}
							name={here.name}
							look={{ ...look, kept }}
							start={here.start}
						>
							{(!page || dev) && pin}
						</Answer>
					)}
				</div>
				{(!page || dev || pins.length > 0) && (
					<div className={css.stack} data-arc-pins>
						<h2 className={css.title}>{t("pinned")}</h2>
						{pins.length === 0 && <p className={css.quiet}>{t("noPins")}</p>}
						{pins.toReversed().map((receipt) => (
							<Pin key={receipt} receipt={receipt} show={read?.show} look={look}>
								{write && (
									<>
										<Button
											hierarchy="tertiary"
											onClick={() => action.run((ctx) => write.again({ receipt }, ctx))}
										>
											{t("again")}
										</Button>
										<Button
											hierarchy="tertiary"
											onClick={() => action.run((ctx) => write.unpin({ receipt }, ctx))}
										>
											{t("unpin")}
										</Button>
									</>
								)}
							</Pin>
						))}
					</div>
				)}
			</div>
		</div>
	);
	if (sides && areas) {
		const address = here && baseOf(here.shown);
		const first = itemsOf(sides)[0]!.page;
		return (
			<div className={css.frame} data-light data-areas>
				{around}
				<AreasFrame
					said={sides}
					base={address}
					at={stood}
					thing={thing}
					subject={
						stood
							? subjectOf(
									name!,
									stood,
									(page?.tabs?.find(({ id }) => id === tab) ?? page?.tabs?.[0])?.title,
									here?.start,
								)
							: undefined
					}
					state={state}
					fetch={fetch}
					rooms={read && (() => read.rooms({}, BACKGROUND_CONTEXT))}
					doing={doing}
					beat={beat}
					builds={hasCatalogue}
					film={sides.intro && address === first ? () => play(true) : undefined}
					rising={rising}
					go={(to, title) => {
						const { arc, key, start } = placeOf(to);
						return go(arc, key, title ?? titled(arc, key), start);
					}}
				>
					{whole || plain}
					{more}
				</AreasFrame>
				{film && (
					<Intro
						onEnter={() => rise(true)}
						onGone={() => {
							play(false);
							rise(false);
						}}
					/>
				)}
			</div>
		);
	}
	return (
		<div className={css.frame} data-light={light || undefined}>
			{around}
			<div className={css.inside}>
				{sides && (
					<SideBar
						said={sides}
						at={here && baseOf(here.shown)}
						fetch={fetch}
						beat={beat}
						onOpen={(page, title, start) => go(...toArc(page), title, start)}
					/>
				)}
				{whole || plain}
			</div>
			{more}
		</div>
	);
}

/** A page as the sidebar names it: its arc and key. */
const toArc = (page: string) => {
	const { arc, key } = placeOf(page);
	return [arc, key] as const;
};

type Show = (input: { receipt: string }, ctx: typeof BACKGROUND_CONTEXT) => Promise<Shown>;
type Look = Parameters<typeof Answer>[0]["look"];

/** A pinned receipt. What it answered never changes, so it is read once. */
function Pin(props: { receipt: string; show: Show | undefined; look: Look; children: ReactNode }) {
	const { receipt, show, look, children } = props;
	const [shown, setShown] = useState<Shown>();
	const [error, setError] = useState<string>();
	const [metric, pickMetric] = useState<string>();
	const can = show !== undefined;
	// biome-ignore lint/correctness/useExhaustiveDependencies: `show` is a new function per grant; the receipt is what is read
	useEffect(() => {
		let live = true;
		show?.({ receipt }, BACKGROUND_CONTEXT).then(
			(value) => live && setShown(value),
			(problem: unknown) => live && setError(String(problem)),
		);
		return () => {
			live = false;
		};
	}, [receipt, can]);
	if (error) return <ErrorLine text={error} />;
	if (!shown) return null;
	return (
		<Answer shown={shown} name={`${shown.arc} · ${shown.key}`} look={{ ...look, metric, pickMetric }} folded>
			{children}
		</Answer>
	);
}
