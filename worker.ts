// The agents' tools: one verb, and pinning. Everything else is an arc to ask.
import {
	agentKind,
	agentTool,
	defineFacet,
	int,
	map,
	obj,
	opt,
	str,
	unknown,
	Workspace,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	MAKER_NOTE,
	makeAsAgents,
	type SessionObjects,
	thingTools,
	WORKSPACE_FROM,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { mentionExpander } from "@earendil-works/pi-roam/v1/worker/mentions";
import { BoardId, BoardKind, ReceiptMention, Shown } from "./contract.ts";

const BOARD_FROM = `\`board\` from ${agentTool(Workspace.name, "things")} or a make's answer`;

export default defineFacet((_host, self) => {
	mentionExpander(self, ReceiptMention, {
		ids: ({ receipt, room }) => [
			["receipt", receipt],
			["room", room],
		],
		available: async ({ board, room }, _, ctx) => {
			if (ctx.principal?.kind !== "worker" || ctx.principal.session !== room) return { kind: "unavailable" };
			const read = await getThingWith(BoardKind, board, "read", ctx);
			return { kind: (await read.rooms({ room }, ctx)).some((r) => r.room === room) ? "readable" : "unavailable" };
		},
		expand: async ({ board, room, receipt }, _, budget, ctx) => {
			if (ctx.principal?.kind !== "worker" || ctx.principal.session !== room) return { kind: "unavailable" };
			const read = await getThingWith(BoardKind, board, "read", ctx);
			const shown = await read.show({ room, receipt }, ctx);
			const answer = JSON.stringify({ arc: shown.arc, key: shown.key, args: shown.args, value: shown.value });
			const text = budget.lines > 0 ? answer.slice(0, Math.floor(budget.bytes / 4)) : "";
			return {
				kind: "expanded",
				attributes: [["askedBy", shown.askedBy ?? ""]],
				content: text ? [{ type: "text", text }] : [],
				...(text !== answer && { cut: "Partial answer. Ask the original arc and key for current data." }),
			};
		},
	});
	thingTools(self, BoardKind, {
		description: "Arc boards: ask recorded data (arcs) questions (keys), and pin answers for people to see.",
		instructions: INSTRUCTIONS,
		tools: ({ here }) => [make(here), ask(), pin(), unpin(), send()],
	});
});

const INSTRUCTIONS = [
	"An arc is an id plus the keys it lists. Asking an arc for a key runs that key's code on it and answers its value.",
	`Your board: ${agentTool(Workspace.name, "things")}({ kind: "${agentKind(BoardKind.name)}" }), a row's \`thing\`. Without one, make it.`,
	'Start with ask({ board, arc: "home", key: "find", args: { key: "desk" } }): the desks. Ask a desk for `desk`: its guide.',
	"`next` in an answer names the arcs in it and the keys each lists. A key is an arc too: ask it for `markdown` (its " +
		"meaning) or `source` (its code).",
	"A key of type sqlite also takes your own query as `source`, run on that arc's rows alone.",
	"To build a screen, ask kit for `kitGuide`. A page is an answer that lists asks and the component to draw each with; `next` " +
		'on home find { key: "page" } has this world\'s.',
	"To create or edit a saved desk, ask kit.builder for kitGuide. Ask kit desks for the list or {id} for pages. " +
		"Preview with kit desks {draft}, then kit saveDesk with that draft when asked to save. Use the current revision as base. Never edit plugin files.",
	"Ask kit library to discover published designs and live calculations in this world. Use {item,version} as a draft template or read its pages. " +
		"Inspect dependencies with kit library {pages}. For upgrades ask kit library {item,version,pages}, then preview. Only a person can publish to the world.",
	"In a desk session, kit desks lists that desk alone and the answer has room. Read kit focus {id} for the shared page, tab and selections. Use those values with the desk’s tile asks. " +
		"Present findings with kit present {id,revision,page,tab,held,called,note,receipt} using a zero-based page and an answer receipt from here. " +
		"For changes in a room, preview with kit desks {draft}, check problems, then present the preview receipt so an editor can review and save. Keep private work in this session. Never send or pin it on a world board.",
	"What takes long or can be done side by side goes in the background: `send` starts a run that answers one question by " +
		"itself, and you are told how it ended. Go on meanwhile, or end your turn. People see your runs beside their own.",
	"Every ask leaves a receipt with the full answer. To show a person something, pin its `receipt`. Say which receipt " +
		"a number comes from.",
].join("\n");

function ask() {
	return defineTool({
		name: "ask",
		description: `Asks an arc for one of the keys it lists, through a board (${BOARD_FROM}). Answers the value and its receipt.`,
		parameters: obj({ board: BoardId, arc: str(), key: str(), args: opt(map(unknown())), source: opt(str()) }),
		structuredOutputSchema: Shown,
		replay: "safe", // the call id: a rerun leaves no second receipt
		execute: async ({ board, ...input }, api, context) =>
			answered(
				await chord(
					async (ctx) =>
						(await getThingWith(BoardKind, board, "read", ctx)).ask({ ...input, call: api.callId }, ctx),
					context,
				),
			),
	});
}

function pin() {
	return defineTool({
		name: "pin",
		description: `Pins a receipt on a board (${BOARD_FROM}), for everyone on it. Answers how many are pinned.`,
		parameters: obj({ board: BoardId, receipt: str() }),
		structuredOutputSchema: obj({ pinned: int() }),
		replay: "safe",
		execute: async ({ board, receipt }, _api, context) =>
			answered({
				pinned: await chord(
					async (ctx) => (await getThingWith(BoardKind, board, "write", ctx)).pin({ receipt }, ctx),
					context,
				),
			}),
	});
}

function unpin() {
	return defineTool({
		name: "unpin",
		description: `Takes a receipt off a board (${BOARD_FROM}). Answers how many are left.`,
		parameters: obj({ board: BoardId, receipt: str() }),
		structuredOutputSchema: obj({ pinned: int() }),
		replay: "safe",
		execute: async ({ board, receipt }, _api, context) =>
			answered({
				pinned: await chord(
					async (ctx) => (await getThingWith(BoardKind, board, "write", ctx)).unpin({ receipt }, ctx),
					context,
				),
			}),
	});
}

function send() {
	return defineTool({
		name: "send",
		description: `Starts a run in the background, through a board (${BOARD_FROM}): another agent answers one question from this world's arcs by itself, and its answer comes to you as a message. Say all it needs to know in \`text\`: it sees nothing of this conversation. \`about\` is the id of what it is about, such as a request. Answers the run's id.`,
		parameters: obj({
			board: BoardId,
			text: str({ min: 1, max: 20_000 }),
			title: opt(str({ max: 200 })),
			about: opt(str()),
		}),
		structuredOutputSchema: obj({ run: str() }),
		execute: async ({ board, ...input }, _api, context) =>
			answered({
				run: await chord(
					async (ctx) =>
						(await (await getThingWith(BoardKind, board, "work", ctx)).send({ ...input, kind: "once" }, ctx)).id,
					context,
				),
			}),
	});
}

function make(here: SessionObjects["here"]) {
	return defineTool({
		name: "make",
		description: `Makes an empty board in your session, or in a place (${WORKSPACE_FROM}). Answers \`{ board }\`. ${MAKER_NOTE}`,
		parameters: obj({ workspace: opt(WorkspaceId), name: str({ min: 1, max: 200 }) }),
		structuredOutputSchema: obj({ board: BoardId }),
		execute: async ({ workspace, name }, _api, context) =>
			answered({
				board: await chord((ctx) => makeAsAgents(here, workspace, BoardKind, { name, input: {} }, ctx), context),
			}),
	});
}
