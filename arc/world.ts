/**
 * The Arc world this repository serves: core's keys, the kit, and one `home.json`. Nothing of core's populations is
 * exposed. `ARC_WORLD` is another folder with its own `home.json`, `keys/`, `pages/` and `data/`; without it, ours.
 */
import {
	existsSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	readlinkSync,
	symlinkSync,
	unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { type HomeFile, readHomeFile, type SyncReport, sync } from "arc-object/src/core/sync.ts";
import { REPO_ROOT as CORE, openWorld, type World } from "arc-object/src/core/world.ts";
import { listScripts, scriptFolder, writeScripts } from "./scripts.ts";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
/** Read when asked, as a test sets it after this file is loaded. */
const place = () => (process.env.ARC_WORLD ? resolve(process.env.ARC_WORLD) : ROOT);

/** Makes `target` a folder of links, by name, and nothing else. */
function gather(target: string, want: ReadonlyMap<string, string>): string {
	mkdirSync(target, { recursive: true });
	for (const name of readdirSync(target)) {
		const path = join(target, name);
		if (lstatSync(path).isSymbolicLink() && readlinkSync(path) !== want.get(name)) unlinkSync(path);
	}
	for (const [name, path] of want) if (!existsSync(join(target, name))) symlinkSync(path, join(target, name));
	return target;
}

const folders = () => new Set([join(place(), "keys"), join(ROOT, "keys"), join(CORE, "keys")]);
/** Whether it is a key of the world, the kit or the core. */
export const shipped = (name: string) => [...folders()].some((folder) => existsSync(join(folder, name)));

/** A world reads keys from one folder, so link everyone's keys into it. The world's own win a shared name, then the kit's. */
function linkKeys(dataDir: string): string {
	const want = new Map<string, string>();
	for (const from of [...folders(), scriptFolder(dataDir)])
		for (const name of existsSync(from) ? readdirSync(from) : [])
			if (!want.has(name)) want.set(name, join(from, name));
	return gather(join(dataDir, "keys"), want);
}

/** The approved scripts, as they stand now: when a world opens, and after a person decides. */
export function syncScripts(world: World): void {
	writeScripts(world.dataDir);
	linkKeys(world.dataDir);
	listScripts(world, shipped);
}

/** A backing is one folder too: the kit's own guides or examples, and the one each component has in its folder. */
function linkKit(target: string, own: "arcs" | "examples", each: "guide.md" | "example.json"): string {
	const want = new Map(readdirSync(join(ROOT, "kit", own)).map((name) => [name, join(ROOT, "kit", own, name)]));
	for (const folder of ["components", "kit/designs"])
		for (const name of readdirSync(join(ROOT, folder))) {
			const file = join(ROOT, folder, name, each);
			if (existsSync(file)) want.set(`kit.${name}${extname(each)}`, file);
		}
	return gather(target, want);
}

export function open(
	dataDir = process.env.ARC_DATA_DIR ?? join(place(), place() === ROOT ? "../data" : "data"),
): World {
	// What the kit's own keys run: this node, on the same check the board uses.
	process.env.ARC_NODE = process.execPath;
	const built = join(ROOT, "kit/tool.mjs"); // in a release
	process.env.ARC_KIT_TOOL = existsSync(built) ? built : join(ROOT, "kit/tool.ts");
	// Each of those asks starts a node of its own. With its compiled code kept, that takes about a third less.
	process.env.NODE_COMPILE_CACHE ??= join(tmpdir(), "arc-roam-compiled");
	// Reading a year of prices, or a website, takes more than core's 30 seconds.
	return openWorld({ root: place(), dataDir, keysDir: linkKeys(dataDir), codeTimeoutMs: 120_000 });
}

/** A home holds one backing per key name, so a second `check` would leave the kit's or the world's answering nothing, unsaid. */
function refuseClash(kit: HomeFile, own: HomeFile): void {
	const folder = (name: string) => place() !== ROOT && existsSync(join(place(), "keys", name));
	const taken = [
		...Object.keys(kit.keys ?? {}).filter((name) => own.keys?.[name] || folder(name)),
		...Object.keys(kit.backings ?? {}).filter((name) => own.backings?.[name]),
	];
	if (taken.length > 0)
		throw new Error(`the kit already uses the name ${taken.join(", ")}: call this world's own something else`);
}

/** Arcs a world names one by one, with the links between them, where no table or folder holds them: its `arcs.json`. */
function named(world: World): void {
	const file = join(place(), "arcs.json");
	if (!existsSync(file)) return;
	const { arcs = {}, links = [] } = JSON.parse(readFileSync(file, "utf8")) as {
		arcs?: Record<string, string[]>;
		links?: [from: string, kind: string, to: string][];
	};
	world.home.transaction(() => {
		for (const id of Object.keys(arcs)) world.home.ensure(id);
		for (const [id, keys] of Object.entries(arcs)) world.home.addKeys(id, keys);
	});
	for (const [from, kind, to] of links) world.links.link(from, kind, to);
}

/** The kit, then the world's own declarations. */
export function syncRoam(world: World, file?: string, library = world.dataDir): SyncReport {
	const kit: HomeFile = readHomeFile(join(ROOT, "kit/home.json"));
	// Beside the receipts, wherever those are.
	kit.backings = {
		...kit.backings,
		"kit.arcs": { location: linkKit(join(world.dataDir, "kit/arcs"), "arcs", "guide.md") },
		"kit.examples": { location: linkKit(join(world.dataDir, "kit/examples"), "examples", "example.json") },
		"kit.work": { location: world.dataDir },
		"kit.library": { location: library },
		"kit.workRows": { location: join(world.dataDir, "work.sqlite3"), scope: { runs: "arc" } },
	};
	const own = file ?? process.env.ARC_HOME_FILE ?? join(place(), "home.json");
	refuseClash(kit, readHomeFile(own));
	const first = sync(world, kit);
	world.home.setKeys("kit", [
		"kitGuide",
		"choose",
		"compose",
		"catalogue",
		"desks",
		"saveDesk",
		"library",
		"publishDesk",
		"shared",
		"receipts",
		"setups",
		"saveSetup",
		"focus",
		"present",
		"check",
		"look",
		"world",
		"sidebar",
		"scripts",
		"proposeScript",
	]); // the one arc that answers for all of them
	for (const name of readdirSync(join(ROOT, "kit/designs"))) {
		if (name.startsWith("template.") && existsSync(join(ROOT, "kit/designs", name, "data.ts")))
			world.home.addKeys(`kit.${name}`, ["illustrate"]);
	}
	world.home.ensure("work");
	world.home.addKeys("work", ["workRuns", "workAsks", "workReplies", "workTable", "workAnswer"]);
	const second = sync(world, own);
	named(world);
	syncScripts(world);
	const redeclared = { ...first.redeclared, ...second.redeclared };
	return {
		arcs: second.arcs,
		populations: { ...first.populations, ...second.populations },
		...(Object.keys(redeclared).length > 0 && { redeclared }),
	};
}
