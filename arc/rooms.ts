// Roam owns membership. Each desk session has its own home, graph, revisions and receipts.
// Its keys and their configured source data are still those of this world.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { World } from "arc-object/src/core/world.ts";

const root = (world: World) => join(world.dataDir, "rooms");
export const directory = (world: World, room: string) => join(root(world), Buffer.from(room).toString("base64url"));

export function entry(world: World, room: string) {
	const path = join(directory(world, room), "desks.sqlite3");
	if (!existsSync(path)) return;
	const db = new DatabaseSync(path, { readOnly: true });
	try {
		if (!db.prepare("select 1 from sqlite_master where type='table' and name='revisions'").get()) return;
		const row = db.prepare("select id,name,revision,at from revisions order by revision desc limit 1").get();
		if (row) return { room, id: row.id, name: row.name, revision: row.revision, at: row.at };
	} finally {
		db.close();
	}
}

export function rooms(world: World) {
	if (!existsSync(root(world))) return [];
	return readdirSync(root(world)).flatMap((name) => {
		const row = entry(world, Buffer.from(name, "base64url").toString());
		return row ? [row] : [];
	});
}
