/**
 * The desk a released copy comes with, put into the world it opens. The world is the person's: a file they changed, or
 * took away, stays as they left it, and an update brings only what they didn't touch. `data/shipped.json` keeps what
 * was put there. A name that ends in `.gz` is a database, written without it.
 */
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import { copyFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { isDeepStrictEqual } from "node:util";
import { createGunzip } from "node:zlib";

type Section = Record<string, unknown>;
type Home = Record<string, Section>;
interface Shipped {
	/** Each file with its sha256, as `bin/release` wrote them. */
	files: Record<string, string>;
	home: Home;
	packages: string[];
}

const NOTHING: Shipped = { files: {}, home: {}, packages: [] };
const read = <T>(path: string, or: T): T => (existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : or);
const hash = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
const lines = (path: string) =>
	existsSync(path)
		? readFileSync(path, "utf8")
				.split("\n")
				.map((line) => line.trim())
				.filter((line) => line && !line.startsWith("#"))
		: [];
const named = (line: string) =>
	line
		.split(/[^A-Za-z0-9._-]/, 1)[0]!
		.toLowerCase()
		.replaceAll("_", "-");

/** What someone has, with what came before replaced by what comes now. A name they declared themselves stays theirs. */
export function merge(own: Home, was: Home, now: Home): Home {
	const out: Home = structuredClone(own);
	for (const section of new Set([...Object.keys(was), ...Object.keys(now)])) {
		const have = out[section] ?? {};
		out[section] = have;
		for (const [name, value] of Object.entries(was[section] ?? {}))
			if (isDeepStrictEqual(have[name], value)) delete have[name];
		for (const [name, value] of Object.entries(now[section] ?? {})) have[name] ??= value;
	}
	return out;
}

/** Whether the desk could be put there. `from` is its folder in the plugin, `place` the world. */
export async function install(from: string, place: string): Promise<void> {
	const manifest = join(from, "files.json");
	if (!existsSync(manifest)) return;
	const kept = join(place, "data", "shipped.json");
	const was = read(kept, NOTHING);
	const now: Shipped = {
		files: read<Record<string, string>>(manifest, {}),
		home: read<Home>(join(from, "home.json"), {}),
		packages: lines(join(from, "requirements.txt")),
	};
	if (isDeepStrictEqual(was, now)) return;
	mkdirSync(join(place, "data"), { recursive: true });

	for (const [name, sha] of Object.entries(now.files)) {
		const packed = name.endsWith(".gz");
		const target = join(place, packed ? name.slice(0, -3) : name);
		const before = was.files[name];
		if (packed) {
			if (before === sha && existsSync(target)) continue;
			mkdirSync(dirname(target), { recursive: true });
			await pipeline(createReadStream(join(from, name)), createGunzip(), createWriteStream(`${target}.part`));
			for (const beside of ["-wal", "-shm"]) await rm(`${target}${beside}`, { force: true });
			renameSync(`${target}.part`, target);
			continue;
		}
		// Theirs: there without us, changed since, or taken away.
		if (existsSync(target) ? hash(target) !== before : before !== undefined) continue;
		if (before === sha) continue;
		mkdirSync(dirname(target), { recursive: true });
		await copyFile(join(from, name), target);
	}
	for (const [name, sha] of Object.entries(was.files)) {
		if (now.files[name]) continue;
		const target = join(place, name.replace(/\.gz$/, ""));
		if (name.endsWith(".gz") || (existsSync(target) && hash(target) === sha)) await rm(target, { force: true });
	}

	const home = join(place, "home.json");
	await writeFile(home, `${JSON.stringify(merge(read<Home>(home, {}), was.home, now.home), null, "\t")}\n`);
	const wants = join(place, "requirements.txt");
	const own = lines(wants).filter((line) => !was.packages.includes(line));
	const taken = new Set(own.map(named));
	await writeFile(wants, `${[...own, ...now.packages.filter((line) => !taken.has(named(line)))].join("\n")}\n`);
	// Last, so an install that was cut off is done again.
	await writeFile(kept, `${JSON.stringify(now)}\n`);
}
