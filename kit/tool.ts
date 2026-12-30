/**
 * What the kit's keys run, so that a key and the board share one check: `shape`, `check`, `look` or `world`, an arc, and
 * for the last two how, as JSON. `validate` reads a desk’s pages on stdin. The answer is JSON on stdout.
 * `check` asks what each tile asks, once with nothing pressed and once with the first row that sets something pressed.
 */
import { readFileSync } from "node:fs";
import { checkValue } from "@earendil-works/pi-roam/v1";
import { askAsync } from "arc-object/src/core/ask.ts";
import type { Args, Json } from "arc-object/src/core/runners.ts";
import { closeWorld, type World } from "arc-object/src/core/world.ts";
import { open } from "../arc/world.ts";
import { COMPONENTS } from "../components/index.ts";
import {
	columnProblem,
	filled,
	fits,
	isPage,
	linkProblem,
	linksOf,
	pageAt,
	pageProblems,
	partsOf,
	pressable,
	specOf,
} from "./fit.ts";
import { look } from "./look.ts";
import { type Page, PageSchema } from "./specs.ts";
import { type Part, parts } from "./world.ts";

const [what, arc = "", how = "{}"] = process.argv.slice(2);

function shape(): unknown {
	if (arc === "kit.page" || arc === "kit.tabs" || arc.startsWith("kit.pattern.") || arc.startsWith("kit.template."))
		return PageSchema;
	const spec = Object.entries(COMPONENTS).find(([name]) => `kit.${name}` === arc)?.[1];
	return spec ? { data: spec.data, options: spec.options } : null;
}

async function pageOf(world: World, page: string): Promise<unknown> {
	const { arc, key } = pageAt(page);
	if (["publishDesk", "present", "saveDesk", "saveSetup"].includes(key) || world.home.key(key)?.type === "agent")
		return undefined;
	return world.home.has(arc) ? (await askAsync(world, arc, key)).value : undefined;
}

async function check(): Promise<unknown> {
	const world = open();
	try {
		const at = pageAt(arc);
		const { value: page, status, receipt } = await askAsync(world, at.arc, at.key);
		if (!isPage(page)) return [{ tile: null, ok: false, problem: receipt.error ?? `no page to read: ${status}` }];
		return await checkPage(world, page);
	} finally {
		closeWorld(world);
	}
}

async function checkPage(world: World, page: Page) {
	const found = pageProblems(page);
	const tiles = partsOf(page).flatMap((part) => part.tiles.map((tile) => ({ tile, tab: part.tab?.id })));
	const wrong = (at: number | undefined) => found.filter((p) => p.tile === at).map((p) => p.problem);
	const first: Record<string, unknown> = {};
	const say = (tile: string | null, problems: string[], more: object = {}) => ({
		tile,
		ok: problems.length === 0,
		problem: problems.join("; ") || null,
		...more,
	});
	const out = wrong(undefined).map((problem) => say(null, [problem]));
	const tried = async (i: number, held: Record<string, unknown>) => {
		const { tile } = tiles[i]!;
		// It does something, so it is not tried.
		if (tile.ask) {
			const { arc, key } = tile.ask;
			if (world.home.key(key)?.type === "agent" || (key === "desks" && tile.ask.args?.draft !== undefined))
				return { problems: [`${arc} ${key} cannot be a data source`] };
			if (!world.home.get(arc)?.keys.includes(key)) return { problems: [`${arc} ${key}: unlisted`] };
		}
		if (specOf(tile).waits) return { problems: [] };
		const answer = tile.ask
			? await askAsync(world, tile.ask.arc, tile.ask.key, filled(tile, held) as Args)
			: { value: tile.data as Json, status: "ok", receipt: undefined };
		const refused = !["ok", "empty"].includes(answer.status);
		const problems = refused
			? [`${tile.ask?.arc} ${tile.ask?.key}: ${answer.receipt?.error ?? answer.status}`]
			: fits(tile, answer.value);
		if (tile.ask && problems.length === 0)
			for (const { args, wrong } of specOf(tile).follows?.(answer.value as never) ?? []) {
				const more = { ...filled(tile, held), ...args } as Args;
				const { value, status, receipt } = await askAsync(world, tile.ask.arc, tile.ask.key, more);
				const lost = ["ok", "empty"].includes(status) ? wrong(value) : (receipt.error ?? status);
				if (lost) problems.push(lost);
			}
		const rows = refused || problems.length > 0 ? [] : pressable(tile, answer.value);
		// The first row that steers: one with nothing to set would try nothing.
		const sets = Object.entries(tile.sets ?? {});
		const row = rows.find((r) => sets.every(([, column]) => r[column] !== null && r[column] !== undefined));
		for (const [name, column] of sets) first[name] ??= row?.[column];
		return {
			problems,
			...(tile.component !== "text" && { rows: rows.length }),
			ms: Math.round(answer.receipt?.ms ?? 0),
		};
	};
	for (const { tab } of partsOf(page)) {
		if (typeof tab?.note !== "object" || wrong(undefined).length > 0) continue;
		const { arc, key, args = {} } = tab.note;
		if (world.home.key(key)?.type === "agent") {
			out.push(say(null, [`tabs.${tab.id}.note: ${arc} ${key} is an agent’s, and a tab can’t wait for it`]));
			continue;
		}
		const { value, receipt } = await askAsync(world, arc, key, args as Args);
		if (typeof value !== "string" || value === "")
			out.push(say(null, [`tabs.${tab.id}.note: ${receipt.error ?? `${arc} ${key} answers with no words`}`]));
	}
	for (const [i, { tile, tab }] of tiles.entries()) {
		const problems = wrong(i);
		if (problems.length === 0 && tile.opensPage !== undefined) {
			const lost = linkProblem(tile, await pageOf(world, tile.opensPage));
			if (lost) problems.push(lost);
		}
		for (const link of problems.length > 0 ? [] : linksOf(tile)) {
			const { page } = link.opens;
			const lost = columnProblem(link, await pageOf(world, page));
			if (lost) problems.push(lost);
		}
		const { problems: more, ...rest } = problems.length > 0 ? { problems: [] } : await tried(i, {});
		out.push(say(tile?.title ?? `tile ${i}`, [...problems, ...more], { ...(tab && { tab }), ...rest }));
	}
	for (const [i, { tile, tab }] of tiles.entries()) {
		const pressed = JSON.stringify(filled(tile, first));
		if (wrong(i).length > 0 || pressed === JSON.stringify(filled(tile, {}))) continue;
		const { problems, ...rest } = await tried(i, first);
		out.push(say(tile.title, problems, { ...(tab && { tab }), ...rest, pressed: filled(tile, first) }));
	}
	return out;
}

async function validate() {
	const world = open();
	try {
		const pages: Page[] = JSON.parse(readFileSync(0, "utf8"));
		const problems: string[] = [];
		for (const [index, page] of pages.entries()) {
			const wrong = checkValue(PageSchema, page);
			if (wrong) {
				problems.push(`Page ${index + 1} · ${wrong}`);
				continue;
			}
			for (const row of await checkPage(world, page)) {
				if (!row.ok) problems.push([page.title, row.tile, row.problem].filter(Boolean).join(" · "));
			}
		}
		return problems;
	} finally {
		closeWorld(world);
	}
}

async function around(how: Part): Promise<unknown> {
	const world = open();
	try {
		return await parts(world, how);
	} finally {
		closeWorld(world);
	}
}

const DO: Record<string, () => unknown> = {
	look: () => look(arc, JSON.parse(how)),
	world: () => around(JSON.parse(how)),
	check,
	shape,
	validate,
};
const said = await DO[what!]!();
process.stdout.write(JSON.stringify(said));
