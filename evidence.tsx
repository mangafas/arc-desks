import { BACKGROUND_CONTEXT, type FacetSelf, idOf } from "@earendil-works/pi-roam/v1";
import { MonitoringIcon, SheetFrame, useThing, useThings } from "@earendil-works/pi-roam/v1/web";
import { type LookProps, mentionType, type SourceProps } from "@earendil-works/pi-roam/v1/web/mentions";
import { type ComposerButtonProps, composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { useContext, useEffect, useState } from "react";
import { addressOf } from "./address.ts";
import { BoardAccess } from "./board.tsx";
import type { Shown } from "./contract.ts";
import { BoardKind, ReceiptMention, type ReceiptSubject } from "./contract.ts";
import { messages } from "./messages.ts";
export type Evidence = { id: string; arc: string; key: string; at: string };
export function ReceiptCard({ shown }: { shown: Shown }) {
	return (
		<article data-arc-evidence={shown.receipt}>
			<strong>
				{shown.arc} · {shown.key}
			</strong>
			<p>{shown.line}</p>
			<small>
				{shown.askedBy} · {new Date(shown.at).toLocaleString()} · {shown.receipt}
			</small>
			<pre style={{ overflow: "auto", maxHeight: "40vh", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
				{JSON.stringify({ args: shown.args, answer: shown.value }, null, 2)}
			</pre>
		</article>
	);
}

export function receiptMentions(self: FacetSelf) {
	composerPart(self, { slot: "footer", part: "arc.roam.desk", component: DeskLink });
	mentionType(self, ReceiptMention, {
		title: messages.message("receipts"),
		icon: MonitoringIcon,
		source: Suggestions,
		look: { shows: () => true, component: Receipt },
	});
}
const READ = [] as const;
function Suggestions({ where, base, purpose, query, report }: SourceProps<ReceiptSubject>) {
	const room = where.session;
	const boards = useThings(where.workspace, { kind: BoardKind });
	const row = boards.kind === "ready" ? boards.rows[0] : undefined;
	const board = row && idOf(BoardKind, row);
	const hold = useThing(BoardKind, where.workspace, board, READ);
	const read = hold.kind === "ready" ? hold.held.can.read : undefined;
	useEffect(() => {
		const none = () => report({ query, items: [], done: true });
		if (!base || purpose !== "insert" || !room || !board || !read) return none();
		let live = true;
		const timer = setTimeout(() => {
			read
				.ask(
					{ arc: "kit", key: "evidence", room, args: { query: query.replace(/^receipts?\s*/i, "") } },
					BACKGROUND_CONTEXT,
				)
				.then(
					(result) => {
						if (!live) return;
						const rows = Array.isArray(result.value) ? (result.value as Evidence[]) : [];
						report({
							query,
							done: true,
							items: rows.map(({ arc, key, id, at }, i) => ({
								key: id,
								label: `${arc} · ${key} · ${id.slice(-6)}`,
								hint: new Date(at).toLocaleString(),
								score: 100 - i,
								subject: { board, room, receipt: id },
							})),
						});
					},
					() => {
						if (live) none();
					},
				);
		}, 160);
		return () => {
			live = false;
			clearTimeout(timer);
		};
	}, [read, board, query, room, report, base, purpose]);
	return null;
}
function Receipt({ subject: { room, board, receipt }, ended }: LookProps<ReceiptSubject>) {
	const hold = useThing(BoardKind, room, board, READ);
	const read = hold.kind === "ready" ? hold.held.can.read : undefined;
	const [shown, show] = useState<Shown>();
	const [error, fail] = useState("");
	useEffect(() => {
		if (!read) return;
		let live = true;
		read.show({ receipt, room }, BACKGROUND_CONTEXT).then(
			(value) => live && show(value),
			() => live && fail("Receipt unavailable"),
		);
		return () => {
			live = false;
		};
	}, [read, room, receipt]);
	return (
		<SheetFrame title="Arc receipt" onClose={() => ended("closed")}>
			{!read && hold.kind !== "loading" ? (
				"Receipt unavailable"
			) : shown && read ? (
				<ReceiptCard shown={shown} />
			) : (
				error || "Opening…"
			)}
		</SheetFrame>
	);
}

// A session invite opens Roam’s own conversation. Give guests a path back to its desk.
function DeskLink({ where }: ComposerButtonProps) {
	const embedded = useContext(BoardAccess);
	if (embedded || !where.session) return null;
	return <SessionDesk room={where.session} />;
}
function SessionDesk({ room }: { room: ReceiptSubject["room"] }) {
	const boards = useThings(room, { kind: BoardKind });
	const row = boards.kind === "ready" ? boards.rows[0] : undefined;
	const hold = useThing(BoardKind, room, row && idOf(BoardKind, row), READ);
	const read = hold.kind === "ready" ? hold.held.can.read : undefined;
	const [desk, set] = useState<string>();
	useEffect(() => {
		if (!read) return;
		let live = true;
		read.rooms({ room }, BACKGROUND_CONTEXT).then(
			(rows) => {
				if (live) set(rows[0]?.id);
			},
			() => {
				if (live) set(undefined);
			},
		);
		return () => {
			live = false;
		};
	}, [room, read]);
	if (!desk || !read) return null;
	const address = addressOf({ arc: "kit.builder", key: "example" }, { held: { room, desk }, called: {} });
	return <a href={`/-/${address.split("/").map(encodeURIComponent).join("/")}?app=arc.roam.world`}>Open desk</a>;
}
