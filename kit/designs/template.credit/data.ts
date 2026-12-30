// Translate the book and its history into the same contracts used by any other desk.
import type { Row } from "../../../ui/types.ts";
import type { Page, Tile } from "../../specs.ts";
import { agent } from "./agent.ts";
import { AS_OF, credit, MEASURES } from "./credit.ts";

type Args = Record<string, string | number>;
const views = { ...credit, ...agent };
const read = (name: string, args: Args) => {
	if (!Object.hasOwn(views, name)) throw new Error("Unknown book view");
	return views[name]!(args);
};
const rows = (name: string, args: Args) => read(name, args) as readonly Row[];
const records = (args: Args) => rows("book", args);
const ask = (view: string, args: object) => ({
	arc: "kit.template.credit",
	key: "illustrate",
	args: { view, ...args },
});

export function illustrate(view: string, args: Args): unknown {
	switch (view) {
		case "review": {
			const entry = !args.id && (illustrate("queue", args) as Row[])[0];
			return illustrate("name", entry ? { ...args, id: String(entry.ref) } : args);
		}
		case "name": {
			const name = read("name", { id: String(records(args)[0]?.id) }) as {
				title: string;
				sections: { title: string; fields: Row[] }[];
			} | null;
			return (
				name?.sections.flatMap((s) => s.fields.map((f) => ({ ...f, section: `${name.title} · ${s.title}` }))) ?? []
			);
		}
		case "tiles":
			return rows(view, args).map((r) => ({ ...r, note: `${r.change} ${r.unit} in a week` }));
		case "queue": {
			const ids = new Set(records(args).map((row) => row.id));
			return rows(view, args).filter((row) => ids.has(row.ref));
		}
		case "days":
			return (read(view, args) as string[]).map((id) => ({ id, label: id }));
		case "shockGrid":
			return rows(view, args).map((r) => ({ ...r, basis: 0, recovery: 40 }));
		case "shock":
		case "result": {
			const changes = rows("shock", { spread: 100, ...args });
			return view === "shock"
				? changes
				: [
						{
							id: "result",
							label: "Gain or loss",
							kind: "number",
							signed: true,
							digits: 1,
							unit: "USD m",
							value: changes.reduce((sum, row) => sum + Number(row.pnl), 0),
						},
					];
		}
		case "losses":
		case "tail": {
			const { within, ...scope } = args;
			if (within && (!scope.sector || scope.sector === within)) scope.sector = within;
			return view === "tail" ? read(view, scope) : (read(view, scope) as number[]).map((value) => ({ value }));
		}
		case "options": {
			const { options, values } = read(view, args) as { options: Row[]; values: Record<string, Row> };
			return options.map((r) => ({ ...r, ...values[String(r.id)] }));
		}
		case "cards":
			return rows(view, args).map((r) => ({ ...r, note: r.about, from: `${r.who} · ${r.days} days` }));
		case "steps": {
			const cards = rows("cards", { ...args, id: "" });
			return rows(view, { id: String((cards.find((c) => c.id === args.id) ?? cards[0])?.id) }).map((r) => ({
				...r,
				note: r.said,
				from: [r.who, r.at].filter(Boolean).join(" · "),
			}));
		}
		case "ahead":
		case "dated":
			return rows(view, args).map((r) => ({ ...r, today: AS_OF, ref: r.ref ?? null }));
		case "wakes":
			return rows(view, args).map((r) => ({ ...r, state: r.status }));
		case "wake": {
			const r = read(view, { id: "b13-17", ...args }) as Row | null;
			return r
				? Object.entries({
						title: "Result",
						why: "Woken by",
						status: "State",
						start: "Start",
						end: "End",
						tokens: "Tokens",
					}).map(([id, label]) => ({
						section: r.lane,
						id,
						label,
						value: r[id],
						kind: id === "start" || id === "end" ? "time" : "text",
					}))
				: [];
		}
		case "spans":
			return rows(view, { id: "b13-17", ...args }).map((r) => ({
				...r,
				state: r.ok ? "ok" : "failed",
				...(r.tokens && { note: `${r.tokens} tokens` }),
			}));
		case "changes":
			return rows(view, args).map((r) => ({ ...r, group: r.todo, note: r.why }));
		case "lineage": {
			const graph = read(view, args) as { nodes: Row[]; links: Row[] };
			return { ...graph, nodes: graph.nodes.map((r) => ({ ...r, changed: r.id === args.changed })) };
		}
		case "claims":
			return rows(view, args).map((r) => ({ ...r, note: r.said }));
		case "sources": {
			const claims = rows("claims", args);
			return {
				documents: read("documents", args),
				marks: (claims.find((c) => c.id === args.id) ?? claims[0])?.cites,
			};
		}
		case "tryFigures": {
			const tries = rows("attempts", args);
			return read(view, { id: String((tries.find((t) => t.id === args.id) ?? tries[0])?.id) });
		}
		case "breakdown":
			return breakdown(args);
		case "members": {
			const { down, across, row, column } = args;
			return records(args).filter(
				(r) => (!row || r[String(down)] === row) && (!column || r[String(across)] === column),
			);
		}
		default:
			return read(view, args);
	}
}

function breakdown(args: Args): Page {
	const heat = args.prefix === "heat";
	const {
		down = "sector",
		across = heat ? "rating" : "region",
		measure = "net",
		draw = "heat",
		sector,
		rating,
		region,
	} = args;
	const scope = { sector, rating, region };
	const dimensions = ["region", "sector", "rating", "bucket"];
	if (!dimensions.includes(String(down)) || !dimensions.includes(String(across)) || !Object.hasOwn(MEASURES, measure))
		throw new Error("Unknown dimension or measure");
	const data = rows("cross", { ...args, rows: down, columns: across });
	const value = { id: String(measure), ...MEASURES[measure]! };
	const prefix = (heat ? "heat" : "explore") + down + across;
	const sets = { [`${prefix}Row`]: "row", [`${prefix}Column`]: "column" };
	const title = `${value.label} by ${down} and ${across}`;
	const common = { title, data, sets, wide: true };
	let chart: Tile;
	switch (draw) {
		case "rows":
			chart = {
				...common,
				component: "grid",
				options: { columns: [{ id: "row", label: down }, { id: "column", label: across }, value] },
			};
			break;
		case "dots":
			chart = {
				...common,
				component: "chart",
				options: {
					mark: "scatter",
					x: { id: "names", label: "Names" },
					y: value,
					also: [
						{ id: "row", label: down, scale: "category" },
						{ id: "column", label: across, scale: "category" },
					],
				},
			};
			break;
		case "bars": {
			// A horizontal bar for each pair keeps negative measures and all the drill-down targets.
			chart = {
				...common,
				component: "chart",
				data: data.map((r) => ({ ...r, pair: `${r.row} · ${r.column}` })),
				options: { mark: "bar", across: true, x: { id: "pair", label: "Group", scale: "category" }, y: value },
			};
			break;
		}
		default:
			chart = {
				...common,
				component: "heatmap",
				options: { row: "row", column: "column", value, diverging: measure === "cs01" },
			};
	}
	return {
		title,
		tiles: [
			chart,
			{
				title: "Names",
				component: "grid",
				wide: true,
				sets: { item: "id" },
				ask: ask("members", { ...scope, down, across, row: `$${prefix}Row`, column: `$${prefix}Column` }),
				options: {
					toolbar: true,
					columns: [
						{ id: "name", label: "Name" },
						{ id: "sector", label: "Sector" },
						{ id: "rating", label: "Rating" },
						{ id: "region", label: "Region" },
						value,
					],
				},
			},
			{ title: "Terms and risk", wide: true, component: "record", ask: ask("name", { ...scope, id: "$item" }) },
		],
	};
}
