/**
 * Scripts people approved. An agent's draft is a row in `scripts.sqlite3` and nothing runs it. What a person approves is
 * written as a key's folder and listed on the arc `scripts`, so any page can ask it.
 *
 * To decide is no key: a page, or a key that asks others, could then ask it in a person's name.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { declare, type World } from "arc-object/src/core/world.ts";

const ARC = "scripts";
export type Say = "approve" | "decline" | "off";
export interface Decision {
	name: string;
	revision: number;
	say: Say;
	/** To approve: the code as it was read. */
	source?: string;
	/** The host says these two. */
	who: string;
	by: string;
}
type Draft = { name: string; revision: number; meaning: string; source: string; args: string; who: string };

/** A private desk has a home of its own, and the scripts of its world. */
const library = (dataDir: string) => (basename(dirname(dataDir)) === "rooms" ? dirname(dirname(dataDir)) : dataDir);
/** Where the approved ones are, each a key's folder. */
export const scriptFolder = (dataDir: string) => join(library(dataDir), "scripts");
const file = (dataDir: string) => join(library(dataDir), "scripts.sqlite3");

/** What was approved last of each and not turned off since. */
function approved(dataDir: string): Draft[] {
	if (!existsSync(file(dataDir))) return [];
	const db = new DatabaseSync(file(dataDir), { readOnly: true });
	try {
		if (!db.prepare("select 1 from sqlite_master where name = 'decisions'").get()) return [];
		return db
			.prepare(
				`select d.* from decisions s join drafts d using (name, revision) where s.say = 'approve' and s.n =
				 (select max(n) from decisions where name = s.name and say in ('approve', 'off')) order by name`,
			)
			.all() as unknown as Draft[];
	} finally {
		db.close();
	}
}

/** Makes the folders say what was approved, whatever was in them. */
export function writeScripts(dataDir: string): void {
	const folder = scriptFolder(dataDir);
	const want = approved(dataDir);
	for (const name of existsSync(folder) ? readdirSync(folder) : [])
		if (!want.some((draft) => draft.name === name)) rmSync(join(folder, name), { recursive: true, force: true });
	for (const { name, source, meaning } of want) {
		mkdirSync(join(folder, name), { recursive: true });
		for (const [part, text] of [
			["source.py", source],
			["meaning.md", `${meaning}\n`],
		] as const) {
			const path = join(folder, name, part);
			if (existsSync(path) && readFileSync(path, "utf8") === text) continue;
			// In one step, as one may be read meanwhile.
			const next = join(folder, name, `.${part}.${process.pid}`);
			writeFileSync(next, text);
			renameSync(next, path);
		}
	}
}

/** Lists them on their arc. A name the world or the kit has taken since stays theirs. */
export function listScripts(world: World, taken: (name: string) => boolean): void {
	const names = approved(world.dataDir)
		.map(({ name }) => name)
		.filter((name) => !taken(name));
	if (names.length === 0 && !world.home.has(ARC)) return;
	// They run in the world's own folder, where its files are.
	declare(world, { keys: Object.fromEntries(names.map((name) => [name, { type: "code", backing: "kit.place" }])) });
	world.home.ensure(ARC);
	world.home.setKeys(ARC, names);
}

/** Keeps what a person said of a draft. Answers with that draft, to tell whoever wrote it. */
export function decide(world: World, { name, revision, say, source, who, by }: Decision): Draft {
	if (!["approve", "decline", "off"].includes(say)) throw new Error("Approve it, decline it or turn it off");
	const none = new Error(`There is no version ${revision} of the script ${name}`);
	if (!existsSync(file(world.dataDir))) throw none;
	const db = new DatabaseSync(file(world.dataDir), { timeout: 5_000 });
	try {
		db.exec("begin immediate");
		const draft = db.prepare("select * from drafts where name = ? and revision = ?").get(name, revision) as
			| Draft
			| undefined;
		if (!draft) throw none;
		if (say !== "off") {
			const { last } = db.prepare("select max(revision) last from drafts where name = ?").get(name) as {
				last: number;
			};
			if (last !== revision) throw new Error("There is a newer version. Read that one first");
		}
		if (say === "approve" && source !== draft.source) throw new Error("This is not the code that was put forward");
		db.exec(`create table if not exists decisions(n integer primary key, name text, revision integer, say text,
			who text, by_name text, at text)`);
		db.prepare("insert into decisions(name, revision, say, who, by_name, at) values (?, ?, ?, ?, ?, ?)").run(
			name,
			revision,
			say,
			who,
			by,
			new Date().toISOString(),
		);
		db.exec("commit");
		return draft;
	} finally {
		db.close(); // what was not committed is undone
	}
}
