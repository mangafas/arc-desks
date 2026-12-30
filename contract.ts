// A board (`arc.roam.board`): a door to the Arc world, and the receipts pinned on it. A pin is a receipt id: the
// receipt already holds the arc, key, args, answer, source and who asked, so the board stores nothing else.
import {
	arr,
	bool,
	editor,
	type IdOf,
	int,
	type JsonValue,
	map,
	method,
	nullable,
	num,
	obj,
	oneOf,
	opt,
	participant,
	type Static,
	str,
	unknown,
	unsafe,
	viewer,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { defineMentionType } from "@earendil-works/pi-roam/v1/mentions";
import { messages } from "./messages.ts";
import { arcPlugin } from "./plugin.ts";

/** Any JSON: what a key answers is the key's to say. */
const Json = unsafe<JsonValue>({});

/** An answer with its evidence (`arc/serve.ts`, `Shown`). */
export const Shown = obj({
	receipt: str(),
	room: opt(WorkspaceId),
	arc: str(),
	key: str(),
	/** What the key means. */
	line: str(),
	args: Json,
	status: str(),
	value: Json,
	error: nullable(str()),
	at: str(),
	ms: num(),
	variant: nullable(str()),
	askedBy: nullable(str()),
	/** Arcs the answer names, with the keys each lists: what can be asked next. */
	next: map(arr(str())),
});
export type Shown = Static<typeof Shown>;

export const Room = obj({ room: WorkspaceId, id: str(), name: str(), revision: int(), at: str() });
export type Room = Static<typeof Room>;
export const AskInput = obj({
	room: opt(WorkspaceId),
	private: opt(bool()),
	model: opt(ModelChoice),
	arc: str(),
	key: str(),
	args: opt(map(unknown())),
	source: opt(str()),
	/** An agent's call id: a replayed call leaves one receipt. */
	call: opt(str()),
});

/** Something sent off to Arc: a one-off ask that answers and ends, or a conversation that stays (`arc/work.ts`, `Run`). */
export const SendInput = obj({
	kind: oneOf("once", "lasting"),
	text: str({ min: 1, max: 20_000 }),
	title: opt(str({ max: 200 })),
	/** The id of what it is about, such as a request. */
	about: opt(nullable(str({ max: 500 }))),
	/** For a one-off: what is asked. The kit's own agent if left out. */
	arc: opt(str()),
	key: opt(str()),
	args: opt(map(unknown())),
	/** For a conversation: the model it starts with. Roam's own default if left out. */
	model: opt(ModelChoice),
});
export type SendInput = Static<typeof SendInput>;
/** Which run changed. None for a reply. */
export const Changed = obj({ run: nullable(str()) });
export const RunSent = obj({ id: str(), session: nullable(str()) });
export const ReplyInput = obj({
	about: str({ min: 1, max: 500 }),
	answer: opt(str({ max: 200 })),
	text: opt(str({ max: 20_000 })),
});

export const BoardView = arcPlugin.view("board");
export const WorldAppId = arcPlugin.app("world");

export const BoardKind = arcPlugin.thing("board", {
	version: 1,
	make: { atLeast: editor },
	state: { pins: arr(str()) },
	/** A run, reply or desk changed. Listeners refresh within their own grants. */
	events: { changed: Changed },
	methods: {
		ask: method(AskInput, Shown),
		rooms: method(obj({ room: opt(WorkspaceId) }), arr(Room)),
		show: method(obj({ receipt: str(), room: opt(WorkspaceId) }), Shown),
		pin: method(obj({ receipt: str() }), int()),
		unpin: method(obj({ receipt: str() }), int()),
		/** Asks a pin's question once more; the new receipt takes its place. */
		again: method(obj({ receipt: str() }), Shown),
		send: method(SendInput, RunSent),
		stop: method(obj({ run: str() }), str()),
		reply: method(ReplyInput, str()),
		/** Takes back a reply of the caller's own. */
		unreply: method(obj({ reply: str() }), bool()),
	},
	ticks: {
		read: {
			label: messages.message("tickRead"),
			gives: ["pins", "changed", "ask", "rooms", "show"],
			atLeast: viewer,
		},
		write: {
			label: messages.message("tickWrite"),
			gives: ["read", "pin", "unpin", "again"],
			atLeast: participant,
		},
		work: {
			label: messages.message("tickSend"),
			gives: ["read", "send", "stop", "reply", "unreply"],
			atLeast: participant,
		},
	},
});

export type BoardId = IdOf<typeof BoardKind>;
export const BoardId = str<BoardId>();

export const ReceiptMention = defineMentionType(
	arcPlugin.id("receipt"),
	obj({ board: BoardId, room: WorkspaceId, receipt: str() }),
);
export type ReceiptSubject = Static<typeof ReceiptMention.subject>;
