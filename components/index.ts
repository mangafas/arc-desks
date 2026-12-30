// Every component, by the name a page calls it. Each is a folder: what it says of itself, its drawing, its guide and an
// example. Drawings are listed apart, in tiles.ts, as Arc reads this without a screen.
import type { Static } from "@earendil-works/pi-schema";
import activity from "./activity/spec.ts";
import bridge from "./bridge/spec.ts";
import builder from "./builder/spec.ts";
import calendar from "./calendar/spec.ts";
import cells from "./cells/spec.ts";
import changes from "./changes/spec.ts";
import chart from "./chart/spec.ts";
import chat from "./chat/spec.ts";
import claims from "./claims/spec.ts";
import compare from "./compare/spec.ts";
import diff from "./diff/spec.ts";
import distribution from "./distribution/spec.ts";
import figures from "./figures/spec.ts";
import filters from "./filters/spec.ts";
import flow from "./flow/spec.ts";
import formula from "./formula/spec.ts";
import grid from "./grid/spec.ts";
import heatmap from "./heatmap/spec.ts";
import lanes from "./lanes/spec.ts";
import levers from "./levers/spec.ts";
import limits from "./limits/spec.ts";
import members from "./members/spec.ts";
import multiples from "./multiples/spec.ts";
import network from "./network/spec.ts";
import outcomes from "./outcomes/spec.ts";
import part from "./part/spec.ts";
import press from "./press/spec.ts";
import query from "./query/spec.ts";
import queue from "./queue/spec.ts";
import ranges from "./ranges/spec.ts";
import reader from "./reader/spec.ts";
import record from "./record/spec.ts";
import reply from "./reply/spec.ts";
import scripts from "./scripts/spec.ts";
import scrubber from "./scrubber/spec.ts";
import send from "./send/spec.ts";
import settings from "./settings/spec.ts";
import slope from "./slope/spec.ts";
import stack from "./stack/spec.ts";
import stages from "./stages/spec.ts";
import steps from "./steps/spec.ts";
import tables from "./tables/spec.ts";
import text from "./text/spec.ts";
import timeline from "./timeline/spec.ts";
import trace from "./trace/spec.ts";
import treemap from "./treemap/spec.ts";
import tubes from "./tubes/spec.ts";
import words from "./words/spec.ts";

export const COMPONENTS = {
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
export type ComponentName = keyof typeof COMPONENTS;
export const NAMES = Object.keys(COMPONENTS) as readonly ComponentName[];
export type Options = { [C in ComponentName]: Static<(typeof COMPONENTS)[C]["options"]> };
