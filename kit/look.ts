/**
 * What the `look` key runs: a picture of a page as a reader sees it, because `check` can't see. It opens the page in this
 * world's running Roam, in a Chrome of its own that is thrown away after, and writes `looks/<page>….png`: the whole
 * window, 1440 by 900, with what is below its edge left out as it is on a screen. `tall` is all of the page instead.
 *
 * It signs in as the owner, once, and keeps that in the world's `.roam/look-sign-in`: never in an answer or a receipt.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Readable, Writable } from "node:stream";
import { setTimeout as sleep } from "node:timers/promises";
import { ROOT } from "../arc/world.ts";

const world = process.env.ARC_WORLD ? resolve(process.env.ARC_WORLD) : join(ROOT, "..");
const roamDir = join(world, ".roam");
const KEPT = join(roamDir, "look-sign-in");
/** Where Roam's page keeps its sign-in (`SIGN_IN_STORAGE`). */
const STORAGE = "pi.sign-in";
/** A key has 30 seconds in all. */
const PATIENCE = 8_000;

type How = {
	readonly narrow?: boolean | null;
	/** As this machine is set, unless it is said. */
	readonly dark?: boolean | null;
	/** All of the page in one picture, cut to it, however far a reader would have to scroll. */
	readonly tall?: boolean | null;
	/** The tab to open first, by its title. The first one is open if left out. */
	readonly tab?: string | null;
	/** What to press, in order: a tile's title, and what to press in it by its first words. */
	readonly press?: readonly (readonly [tile: string, what: string])[] | null;
};

const roam = (command: string) =>
	execFileSync(join(ROOT, "../node_modules/.bin/pi-roam"), [command, "--dir", roamDir], {
		encoding: "utf-8",
		env: { ...process.env, PATH: `${join(ROOT, "../node_modules/.bin")}:${process.env.PATH}` },
		stdio: ["ignore", "pipe", "ignore"],
	});

function address(): string {
	let said = "";
	try {
		said = roam("status");
	} catch {
		// Not running: said below.
	}
	const port = /^running/m.test(said) && /^\s*port\s+(\d+)/m.exec(said)?.[1];
	if (!port) throw new Error("This world's Roam isn't running. Start it first: ./roam start");
	return `http://127.0.0.1:${port}`;
}

function chrome(): string {
	const found = [
		process.env.ARC_CHROME,
		"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
		"/Applications/Chromium.app/Contents/MacOS/Chromium",
		"/usr/bin/google-chrome",
		"/usr/bin/chromium",
	].find((path) => path && existsSync(path));
	if (!found) throw new Error("No Chrome here. Name one in ARC_CHROME");
	return found;
}

type Send = (method: string, params?: object) => Promise<Record<string, unknown>>;

/** A tab in a Chrome of its own, spoken to over a pipe, so that no port is open while it is signed in. */
async function browser(): Promise<{ send: Send; close: () => Promise<void> }> {
	const profile = mkdtempSync(join(tmpdir(), "arc-look-"));
	const forget = () => rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
	const flags = ["--headless=new", "--remote-debugging-pipe", "--no-first-run"];
	const child = spawn(chrome(), [...flags, `--user-data-dir=${profile}`, "about:blank"], {
		stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"],
	});
	const gone = new Promise<void>((done) => child.once("close", () => done()));
	const waiting = new Map<number, { done: (value: Record<string, unknown>) => void; fail: (e: Error) => void }>();
	const stopped = () => {
		for (const { fail } of waiting.values()) fail(new Error("Chrome stopped"));
		waiting.clear();
	};
	child.once("error", stopped);
	child.once("close", stopped);
	const into = child.stdio[3] as Writable;
	into.on("error", stopped);
	let left = "";
	(child.stdio[4] as Readable).setEncoding("utf-8").on("data", (chunk: string) => {
		const parts = (left + chunk).split("\0");
		left = parts.pop()!;
		for (const part of parts) {
			const { id, result, error } = JSON.parse(part);
			const one = waiting.get(id);
			waiting.delete(id);
			if (error) one?.fail(new Error(error.message));
			else one?.done(result);
		}
	});
	let last = 0;
	const say = (method: string, params: object, sessionId?: string) =>
		new Promise<Record<string, unknown>>((done, fail) => {
			waiting.set(++last, { done, fail });
			into.write(`${JSON.stringify({ id: last, method, params, sessionId })}\0`);
		});
	const close = async () => {
		child.kill();
		await gone;
		forget();
	};
	// Stopped half way, it still leaves no sign-in behind.
	for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => close().then(() => process.exit(1)));
	try {
		const { targetId } = await say("Target.createTarget", { url: "about:blank" });
		const { sessionId } = await say("Target.attachToTarget", { targetId, flatten: true });
		return { send: (method, params = {}) => say(method, params, sessionId as string), close };
	} catch (problem) {
		await close();
		throw problem;
	}
}

/** What the page says of itself. Runs in the page. */
type Seen = {
	readonly signedIn: boolean;
	/** Still on the owner link's page, which goes on by itself. */
	readonly link: boolean;
	/** The page is open, whatever it answered. */
	readonly open: boolean;
	readonly drawn: boolean;
	readonly tiles: readonly {
		readonly title: string;
		readonly state: string | null;
		readonly said: string;
		readonly tight: readonly string[];
	}[];
};
const SEE = (page: string) => `(() => {
	const here = document.querySelector("[data-arc-here]");
	return {
		signedIn: localStorage.getItem(${JSON.stringify(STORAGE)}) !== null,
		link: location.pathname.includes("/sign-in/"),
		open: here?.dataset.arcHere === ${JSON.stringify(page.split("/")[0])} && here.querySelector("[data-arc-page], [data-arc-answer]") !== null,
		drawn: here?.querySelector("[data-arc-page]") != null,
		tiles: [...(here?.querySelectorAll("[data-arc-tile]") ?? [])].filter((tile) => !tile.closest("[hidden]")).map((tile) => {
			const state = tile.querySelector("[data-kit-state]");
			// A chat is the one thing that scrolls in its own window.
			const inside = tile.dataset.arcRoom === "held" ? [] : [...tile.querySelectorAll("*")];
			const scrolls = inside.some((e) => {
				const { overflowX, overflowY } = getComputedStyle(e);
				const can = (way) => way === "auto" || way === "scroll";
				return (can(overflowY) && e.scrollHeight > e.clientHeight + 1) || (can(overflowX) && e.scrollWidth > e.clientWidth + 1);
			});
			const scale = Math.min(1, ...inside.map((e) => Number(e.dataset?.kitScale ?? 1)));
			const tight = [
				...(scrolls ? ["it scrolls inside its card"] : []),
				...(scale < 0.7 ? ["too wide for its place, so drawn at " + Math.round(scale * 100) + "%: give it more width, or fewer columns"] : []),
			];
			return { title: tile.dataset.arcTile, state: state?.dataset.kitState ?? null, said: state?.innerText ?? "", tight };
		}),
	};
})()`;

/** Finds what to press: said exactly, else begun with, else held. Scrolls to it, and says where it is. */
const FIND = (tile: string, what: string) => `(() => {
	const [tile, what] = ${JSON.stringify([tile, what])};
	const shown = [...document.querySelectorAll("[data-arc-here] [data-arc-tile]")].filter((t) => !t.closest("[hidden]"));
	const box = shown.find((t) => t.dataset.arcTile === tile);
	if (!box) return { tiles: shown.map((t) => t.dataset.arcTile) };
	const all = [...box.querySelectorAll("button, [role=button], .ag-row")].filter((e) => !e.disabled && e.getClientRects().length > 0);
	const name = (e) => (e.getAttribute("aria-label") ?? e.innerText ?? e.textContent).replace(/\\s+/g, " ").trim();
	const low = what.toLowerCase();
	const ways = [(n) => n === low, (n) => n.startsWith(low), (n) => n.includes(low)];
	const found = ways.map((way) => all.find((e) => way(name(e).toLowerCase()))).find(Boolean);
	if (!found) return { names: all.map(name).filter(Boolean) };
	found.scrollIntoView({ block: "center", inline: "center" });
	const at = found.getBoundingClientRect();
	return { name: name(found), x: at.x + at.width / 2, y: at.y + at.height / 2 };
})()`;

/** Finds a tab by what a reader sees on it, and says where it is. */
const FIND_TAB = (title: string) => `(() => {
	const all = [...document.querySelectorAll("[data-arc-here] [role=tab]")];
	// A tab may have its number before its title and a note under it.
	const named = (e) => e.innerText.trim().split("\\n")[0].replace(/^\\d+\\s+/, "").trim();
	const said = ${JSON.stringify(title.toLowerCase())};
	const found = all.find((e) => [named(e), e.innerText.trim()].some((name) => name.toLowerCase() === said));
	if (!found) return { names: all.map(named) };
	found.scrollIntoView({ block: "nearest", inline: "center" });
	const at = found.getBoundingClientRect();
	return { x: at.x + at.width / 2, y: at.y + at.height / 2 };
})()`;

/** Beside the earlier ones, never over one: `beds.png`, then `beds-2.png`. */
function save(name: string, picture: Buffer): string {
	mkdirSync(join(world, "looks"), { recursive: true });
	for (let n = 1; ; n++) {
		const file = join(world, "looks", `${name}${n > 1 ? `-${n}` : ""}.png`);
		try {
			writeFileSync(file, picture, { flag: "wx" });
			return file;
		} catch (problem) {
			if ((problem as NodeJS.ErrnoException).code !== "EEXIST") throw problem;
		}
	}
}

export async function look(page: string, { narrow, dark, tall, tab, press }: How): Promise<object> {
	if (!/^[\w.-]+(\/\w+)?$/.test(page)) throw new Error(`"${page}" is no page`);
	const presses = press ?? [];
	const origin = address();
	const { send, close } = await browser();
	const run = async <T>(expression: string): Promise<T> => {
		const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true });
		if (exceptionDetails) throw new Error(`the page: ${JSON.stringify(exceptionDetails)}`);
		return (result as { value: T }).value;
	};
	const see = () => run<Seen>(SEE(page));
	/** Asks again until `enough`. The page may be between two documents, which fails: ask again then too. */
	const until = async (enough: (seen: Seen) => boolean): Promise<Seen | undefined> => {
		for (const end = Date.now() + PATIENCE; Date.now() < end; await sleep(100)) {
			const seen = await see().catch(() => undefined);
			if (seen && enough(seen)) return seen;
		}
		return undefined;
	};
	const width = narrow ? 390 : 1440;
	const size = (height: number) =>
		send("Emulation.setDeviceMetricsOverride", {
			width,
			height,
			deviceScaleFactor: narrow ? 2 : 1,
			mobile: !!narrow,
		});
	const first = narrow ? 844 : 900;
	const url = `${origin}/-/${page}?app=arc.roam.world`;
	try {
		await send("Page.enable");
		await size(first);
		await send("Emulation.setEmulatedMedia", {
			features: [
				...(typeof dark === "boolean" ? [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }] : []),
				{ name: "prefers-reduced-motion", value: "reduce" },
			],
		});
		const settled = (seen: Seen) => !seen.signedIn || seen.open;
		let seen: Seen | undefined;
		if (existsSync(KEPT)) {
			// Once in this tab, so that a sign-in Roam has ended is not put back.
			const token = JSON.stringify(readFileSync(KEPT, "utf-8"));
			await send("Page.addScriptToEvaluateOnNewDocument", {
				source: `if (location.origin === ${JSON.stringify(origin)} && !sessionStorage.getItem("look")) {
					sessionStorage.setItem("look", "1"); localStorage.setItem(${JSON.stringify(STORAGE)}, ${token}); }`,
			});
			await send("Page.navigate", { url });
			seen = await until(settled);
		}
		if (!seen?.signedIn) {
			const link = /http:\/\/\S+\/owner\/#\S+/.exec(roam("start"))?.[0];
			if (!link) throw new Error("Roam gave no owner link");
			// An ended sign-in still in the tab would pass for the new one.
			await run("localStorage.clear()").catch(() => {}); // refused on the blank page of a first look
			await send("Page.navigate", { url: link });
			if (!(await until((s) => s.signedIn && !s.link))) throw new Error("Roam did not sign in");
			const token = await run<string>(`localStorage.getItem(${JSON.stringify(STORAGE)})`);
			rmSync(KEPT, { force: true });
			writeFileSync(KEPT, token, { mode: 0o600 });
			await send("Page.navigate", { url });
			seen = await until(settled);
		}
		if (!seen?.open) throw new Error(`${page} did not open`);
		if (!seen.drawn) throw new Error(`${page} is no page`);
		/** Nothing loads any more, and still doesn't a moment later: a press asks again. */
		const quiet = async () => {
			for (let i = 0; i < 2; i++) {
				await sleep(200);
				await until((s) => s.tiles.every(({ state }) => state !== "loading"));
			}
		};
		await quiet();
		const click = async (x: number, y: number) => {
			for (const type of ["mouseMoved", "mousePressed", "mouseReleased"])
				await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
			// Away again, so that no tooltip covers the picture.
			await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 });
			await quiet();
		};
		if (tab) {
			const found = await run<{ names?: string[]; x: number; y: number }>(FIND_TAB(tab));
			const { names } = found;
			if (names) throw new Error(`No tab "${tab}". There are: ${names.join(", ") || "none"}`);
			await click(found.x, found.y);
		}
		const pressed: string[] = [];
		for (const [tile, what] of presses) {
			type Found = { tiles?: string[]; names?: string[]; name: string; x: number; y: number };
			const found = await run<Found>(FIND(tile, what));
			if (found.tiles) throw new Error(`No tile "${tile}". There are: ${found.tiles.join(", ")}`);
			if (found.names)
				throw new Error(
					`Nothing in "${tile}" to press says "${what}". There is: ${found.names.slice(0, 20).join(" | ") || "nothing"}`,
				);
			const { name, x, y } = found;
			await click(x, y);
			pressed.push(`${tile}: ${name}`);
		}
		/** How much of the page is not in the window, in whatever part of it scrolls down the furthest. */
		const beyond = () =>
			run<number>(`(() => {
				let more = 0;
				// What scrolls may be inside the page, under its heading, so this starts from a tile that shows and goes up.
				const tile = [...document.querySelectorAll("[data-arc-page] [data-arc-tile]")].find((t) => !t.closest("[hidden]"));
				for (let e = tile?.parentElement ?? document.querySelector("[data-arc-page]"); e; e = e.parentElement)
					more = Math.max(more, e.scrollHeight - e.clientHeight);
				return more;
			})()`);
		const below = await beyond();
		let clip: object | undefined;
		if (tall) {
			// Nothing waits below the edge. Twice, as a new height may move things.
			for (let i = 0; i < 2; i++) {
				await size(Math.min((await run<number>("innerHeight")) + (await beyond()), 8000));
				await sleep(200);
			}
			clip = await run<object>(`(() => {
				const { x, y, width, height } = document.querySelector("[data-arc-here]").getBoundingClientRect();
				const edge = Math.min(12, x);
				return { x: x - edge, y: Math.max(0, y - 12), width: width + 2 * edge, height: height + 24, scale: 1 };
			})()`);
		}
		const { data } = await send("Page.captureScreenshot", { format: "png", ...(clip && { clip }) });
		const isDark = await run<boolean>(
			`!document.querySelector("[data-light]") && matchMedia("(prefers-color-scheme: dark)").matches`,
		);
		const name = [
			page.replace("/", "-"),
			tab?.toLowerCase().replace(/[^\w]+/g, "-"),
			narrow && "narrow",
			isDark && "dark",
			presses.length > 0 && "pressed",
			tall && "tall",
		]
			.filter(Boolean)
			.join("-");
		const file = save(name, Buffer.from(data as string, "base64"));
		const { tiles } = await see();
		return {
			picture: file,
			colours: isDark ? "dark" : "light",
			pressed,
			...(!tall && below > 0 && { below: `${below} pixels of the page are below the window's edge` }),
			problems: tiles.flatMap(({ title, state, said, tight }) => [
				...(state === null
					? []
					: [{ tile: title, problem: state === "loading" ? "still loading" : said.replace(/\s*\n\s*/g, ". ") }]),
				...tight.map((problem) => ({ tile: title, problem })),
			]),
		};
	} finally {
		await close();
	}
}
