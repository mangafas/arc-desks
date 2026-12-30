// The Arc world as an app: a board everyone here shares, so that a page can be opened without a session. Its address may
// name a page, or an arc and a key that answers with one. With neither it opens the first page.
import { Button } from "@earendil-works/elanor-react";
import { idOf, PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	type AppProps,
	ErrorLine,
	NotAvailable,
	type RouteShape,
	useAction,
	useMakeIn,
	useMessages,
	useThing,
	useThings,
} from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef } from "react";
import { placeOf } from "./address.ts";
import css from "./board.module.css";
import { Around, Board, READ } from "./board.tsx";
import { BoardKind } from "./contract.ts";
import { messages } from "./messages.ts";

export const worldRoute: RouteShape<string | undefined> = {
	// `<page>` or `<arc>/<key>`, then what the page holds, if anything (address.ts).
	parse: (parts) => {
		const most = parts.at(-1)?.includes("=") ? 3 : 2;
		return parts.length <= most ? { value: parts.length > 0 ? parts.join("/") : undefined, inner: [] } : undefined;
	},
	format: (at) => at?.split("/") ?? [],
};

export function WorldApp({ route }: AppProps<string | undefined>) {
	const { t } = useMessages(messages);
	// A guest can reach the board through an invited session even without a role at Pi.
	const world = useThings(PI_WORKSPACE, { kind: BoardKind });
	const room = route.value && placeOf(route.value).start?.held.room;
	const at =
		typeof room === "string" &&
		room &&
		(world.kind === "unavailable" || (world.kind === "ready" && !world.rows.length))
			? (room as WorkspaceId)
			: PI_WORKSPACE;
	const local = useThings(at, { kind: BoardKind });
	const boards = at === PI_WORKSPACE ? world : local;
	const row = boards.kind === "ready" ? boards.rows[0] : undefined;
	const hold = useThing(BoardKind, at, row && idOf(BoardKind, row), READ);
	const makeIn = useMakeIn();
	const action = useAction();
	const make = () => action.run((ctx) => makeIn(PI_WORKSPACE, BoardKind, { name: t("world"), input: {} }, ctx));
	const none = boards.kind === "ready" && !row;
	const tried = useRef(false);
	// The first to come makes the board, so that a page opens at once. Who may not is told, and can ask someone who may.
	// biome-ignore lint/correctness/useExhaustiveDependencies: once, as soon as there is known to be none
	useEffect(() => {
		if (!none || tried.current) return;
		tried.current = true;
		make();
	}, [none]);
	const lost = boards.kind === "ready" ? hold : boards;
	if (lost.kind === "unavailable" || lost.kind === "failed")
		return (
			<div className={css.board}>
				<Around visible />
				{lost.kind === "failed" ? <ErrorLine text={lost.error} /> : <NotAvailable />}
			</div>
		);
	if (none && !action.error) return null;
	if (none)
		return (
			<div className={css.board}>
				<Around visible />
				<p className={css.quiet}>{t("noBoard")}</p>
				<Button data-arc-make onClick={make}>
					{t("makeBoard")}
				</Button>
				<ErrorLine text={action.error} />
			</div>
		);
	return hold.kind === "ready" ? (
		<Board held={hold.held} address={{ now: route.value, go: route.go, replace: route.replace }} />
	) : null;
}
