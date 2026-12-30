// What draws each component. It doesn't compile while one of them has none.
import activity from "./activity/tile.tsx";
import bridge from "./bridge/tile.tsx";
import builder from "./builder/tile.tsx";
import calendar from "./calendar/tile.tsx";
import cells from "./cells/tile.tsx";
import changes from "./changes/tile.tsx";
import chart from "./chart/tile.tsx";
import chat from "./chat/tile.tsx";
import claims from "./claims/tile.tsx";
import compare from "./compare/tile.tsx";
import diff from "./diff/tile.tsx";
import distribution from "./distribution/tile.tsx";
import figures from "./figures/tile.tsx";
import filters from "./filters/tile.tsx";
import flow from "./flow/tile.tsx";
import formula from "./formula/tile.tsx";
import grid from "./grid/tile.tsx";
import heatmap from "./heatmap/tile.tsx";
import type { ComponentName } from "./index.ts";
import lanes from "./lanes/tile.tsx";
import levers from "./levers/tile.tsx";
import limits from "./limits/tile.tsx";
import members from "./members/tile.tsx";
import multiples from "./multiples/tile.tsx";
import network from "./network/tile.tsx";
import outcomes from "./outcomes/tile.tsx";
import part from "./part/tile.tsx";
import press from "./press/tile.tsx";
import query from "./query/tile.tsx";
import queue from "./queue/tile.tsx";
import ranges from "./ranges/tile.tsx";
import reader from "./reader/tile.tsx";
import record from "./record/tile.tsx";
import reply from "./reply/tile.tsx";
import scripts from "./scripts/tile.tsx";
import scrubber from "./scrubber/tile.tsx";
import send from "./send/tile.tsx";
import settings from "./settings/tile.tsx";
import slope from "./slope/tile.tsx";
import stack from "./stack/tile.tsx";
import stages from "./stages/tile.tsx";
import steps from "./steps/tile.tsx";
import tables from "./tables/tile.tsx";
import text from "./text/tile.tsx";
import type { Draw } from "./tile.ts";
import timeline from "./timeline/tile.tsx";
import trace from "./trace/tile.tsx";
import treemap from "./treemap/tile.tsx";
import tubes from "./tubes/tile.tsx";
import words from "./words/tile.tsx";

export const TILES: Readonly<Record<ComponentName, Draw>> = {
	builder,
	scripts,
	cells,
	words,
	send,
	chat,
	press,
	part,
	reply,
	query,
	grid,
	chart,
	heatmap,
	queue,
	figures,
	record,
	compare,
	stack,
	limits,
	bridge,
	treemap,
	members,
	flow,
	formula,
	slope,
	ranges,
	multiples,
	calendar,
	activity,
	lanes,
	trace,
	stages,
	steps,
	changes,
	diff,
	claims,
	reader,
	outcomes,
	filters,
	scrubber,
	levers,
	settings,
	text,
	distribution,
	timeline,
	network,
	tubes,
	tables,
};
