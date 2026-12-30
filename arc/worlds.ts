/**
 * The Roams running on this computer, whichever folder they serve. Each holds about 280 MB for as long as it is up, and
 * nothing stops one when its page is closed.
 *
 *   worlds                      each with its port, memory, open pages and when it was last written to
 *   worlds stop <port>…         stop these
 *   worlds stop --idle [hours]  stop those with no page open and nothing written for that long (12)
 */
import { execFileSync, spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export interface Running {
	pid: number;
	port: number;
	dir: string;
	/** The server, its supervisor and what they started, in MB. */
	mb: number;
	/** Connections to its port: an open page holds at least one. */
	pages: number;
	/** Hours since its store was written to, by a person, an agent or an `apply`. Null when it can't be read. */
	quiet: number | null;
}

type Row = { pid: number; parent: number; rss: number; command: string };

export function rows(ps: string): Row[] {
	return ps.split("\n").flatMap((line) => {
		const [, pid, parent, rss, command] = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(line) ?? [];
		return command ? [{ pid: Number(pid), parent: Number(parent), rss: Number(rss), command }] : [];
	});
}

/** Supervisors, each with every process below it. The folder is given twice in a supervisor's command: data, then config. */
export function worlds(all: Row[]): { pid: number; port: number; dir: string; pids: number[] }[] {
	return all.flatMap(({ pid, command }) => {
		const [, folders, port] =
			/\/dist\/supervisor\.js (.+) \S+\/pi-roam\.js server\b.*? --port (\d+)/.exec(command) ?? [];
		const half = folders?.slice(0, (folders.length - 1) / 2);
		if (!half || folders !== `${half} ${half}`) return [];
		const pids = [pid];
		for (const at of pids) pids.push(...all.filter((row) => row.parent === at).map((row) => row.pid));
		return [{ pid, port: Number(port), dir: half, pids }];
	});
}

export function idle(world: Pick<Running, "pages" | "quiet">, hours: number): boolean {
	return world.pages === 0 && world.quiet !== null && world.quiet >= hours;
}

const said = (command: string, args: string[]) => spawnSync(command, args, { encoding: "utf-8" }).stdout ?? "";

/** What macOS counts against a process, swapped memory included; `ps` leaves that out, which for an idle one is most of it. */
function memory(pids: number[], all: Row[]): number {
	const seen = process.platform === "darwin" ? said("footprint", pids.map(String)) : "";
	const sizes = [...seen.matchAll(/^.*\[\d+\].*Footprint: ([\d.]+) (KB|MB|GB)/gm)].map(
		([, n, unit]) => Number(n) * { KB: 1 / 1024, MB: 1, GB: 1024 }[unit as "KB" | "MB" | "GB"],
	);
	if (sizes.length === pids.length) return Math.round(sizes.reduce((a, b) => a + b));
	return Math.round(all.filter((row) => pids.includes(row.pid)).reduce((sum, row) => sum + row.rss, 0) / 1024);
}

function quiet(dir: string): number | null {
	const times = ["store.sqlite", "store.sqlite-wal"].flatMap((name) => {
		const at = statSync(join(dir, "server", name), { throwIfNoEntry: false })?.mtimeMs;
		return at ? [at] : [];
	});
	return times.length > 0 ? (Date.now() - Math.max(...times)) / 3_600_000 : null;
}

export function running(): Running[] {
	const all = rows(
		execFileSync("ps", ["-Awwo", "pid=,ppid=,rss=,command="], { encoding: "utf-8", maxBuffer: 1 << 26 }),
	);
	return worlds(all).map(({ pid, port, dir, pids }) => {
		const open = said("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:ESTABLISHED", "-Fn"]);
		const pages = open.split("\n").filter((line) => line.startsWith("n") && line.includes(`:${port}->`)).length;
		return { pid, port, dir, pages, mb: memory(pids, all), quiet: quiet(dir) };
	});
}

function main([command, ...args]: string[]): void {
	const found = running().sort((a, b) => a.port - b.port);
	if (command === undefined) {
		for (const { port, mb, pages, quiet, dir } of found)
			console.log(
				`${port}  ${String(mb).padStart(4)} MB  ${pages > 0 ? "page open" : "no page  "}  quiet ${quiet === null ? "?" : quiet.toFixed(1)} h  ${dir}`,
			);
		console.log(`${found.length} running, ${found.reduce((sum, { mb }) => sum + mb, 0)} MB`);
		return;
	}
	const hours = Number(args[1] ?? 12);
	const byIdle = args[0] === "--idle";
	if (command !== "stop" || args.length === 0 || (byIdle && !(hours >= 0)))
		throw new Error("usage: bin/worlds [stop <port>… | stop --idle [hours]]");
	const missing = byIdle ? [] : args.filter((port) => !found.some((world) => String(world.port) === port));
	if (missing.length > 0) throw new Error(`nothing of ours runs on ${missing.join(", ")}`);
	const chosen = found.filter((world) => (byIdle ? idle(world, hours) : args.includes(String(world.port))));
	for (const { port, dir, mb } of chosen) {
		const { status, stderr } = spawnSync("pi-roam", ["stop", "--dir", dir], { encoding: "utf-8" });
		if (status === 0) console.log(`stopped ${port}, ${mb} MB  ${dir}`);
		else {
			console.error(`${port} did not stop: ${stderr.trim()}`);
			process.exitCode = 1;
		}
	}
	if (chosen.length === 0) console.log("none to stop");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
	try {
		main(process.argv.slice(2));
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	}
}
