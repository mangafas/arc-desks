import { BACKGROUND_CONTEXT, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useContext, useEffect, useState } from "react";
import { BoardAccess } from "../../board.tsx";
import type { Shown } from "../../contract.ts";
import type { Ask } from "../../doing.tsx";
import { type Evidence, ReceiptCard } from "../../evidence.tsx";
import type { Page } from "../../kit/specs.ts";
import type { Start } from "../../page.tsx";
import { Icon } from "../../ui/icon.tsx";
import css from "./builder.module.css";

type Focus = Start & { page: number; by: string; who: string; at: string; note: string; receipt: string | null };
type Shared = { revision: number; focus: Focus | null };
export type Draft = { id: string; name: string; base: number; pages: Page[] };
type Props = {
	room: WorkspaceId | undefined;
	id: string;
	revision: number;
	pages: Page[];
	page: number;
	view: Start;
	ask: Ask;
	join: (focus: Focus) => void;
	editable: boolean;
	present: boolean;
	review: (draft: Draft) => void;
	/** Whether the reader is about to show others what they see, and that they have. */
	sharing: boolean;
	done: () => void;
	refresh: () => void;
};
export function SharedView(props: Props) {
	const { room, id, revision, pages, page, view, ask, join, editable, present, review, sharing, done, refresh } =
		props;
	const board = useContext(BoardAccess);
	const [shared, update] = useState<Shared>();
	const [note, write] = useState("");
	const [receipt, pick] = useState("");
	const [choices, list] = useState<Evidence[]>([]);
	const [shown, inspect] = useState<Shown>();
	const [error, fail] = useState("");
	const [sending, send] = useState(false);
	const focus = shared?.focus;
	const mismatch = shared && revision !== shared.revision;
	const problem = (e: unknown) => fail(e instanceof Error ? e.message : String(e));
	// biome-ignore lint/correctness/useExhaustiveDependencies: a change event invalidates the desk's last presentation
	useEffect(() => {
		let live = true;
		ask("kit", "focus", { id })
			.then(
				(result) => {
					if (!live) return;
					if (result.status !== "ok") throw new Error(result.error ?? result.status);
					update(result.value as Shared);
				},
				(e) => live && problem(e),
			)
			.catch(problem);
		return () => {
			live = false;
		};
	}, [id, room, board?.beat, revision]);
	async function share() {
		send(true);
		fail("");
		try {
			const result = await ask("kit", "present", { id, revision, page, ...view, note, ...(receipt && { receipt }) });
			if (result.status !== "ok") throw new Error(result.error ?? result.status);
			update(result.value as Shared);
			write("");
			pick("");
			inspect(undefined);
			done();
		} catch (e) {
			problem(e);
		} finally {
			send(false);
		}
	}
	async function recent() {
		try {
			const result = await ask("kit", "receipts", {});
			if (result.status !== "ok" && result.status !== "empty") throw new Error(result.error ?? result.status);
			list((result.value ?? []) as Evidence[]);
		} catch (e) {
			problem(e);
		}
	}
	const draft = shown?.key === "desks" ? (shown.value as Draft & { problems?: string[] }) : undefined;
	return (
		<section className={css.shared} aria-label="Shared focus">
			{mismatch ? (
				<div className={css.row}>
					<span>Revision {shared.revision} is available.</span>
					<button type="button" onClick={refresh}>
						Show it
					</button>
				</div>
			) : (
				<>
					{focus && (
						<div className={css.row}>
							<Icon name="eye" />
							<strong>{focus.by}</strong>
							<span>
								{pages[focus.page]?.title ?? "First page proposal"}
								{focus.tab && ` · ${pages[focus.page]?.tabs?.find((t) => t.id === focus.tab)?.title}`}
							</span>
							{Object.entries(focus.held)
								.filter(([, v]) => v != null)
								.map(([k, v]) => (
									<span key={k}>
										{k} · {focus.called[k] || String(v)}
									</span>
								))}
							{focus.note && <span>{focus.note}</span>}
							{pages[focus.page] && (
								<button type="button" onClick={() => join(focus)}>
									Go to view
								</button>
							)}
							{focus.receipt && (
								<button
									type="button"
									onClick={() =>
										board?.can.read
											?.show({ receipt: focus.receipt!, ...(room && { room }) }, BACKGROUND_CONTEXT)
											.then(inspect, problem)
									}
								>
									View evidence
								</button>
							)}
						</div>
					)}
					{shown && shown.receipt === focus?.receipt && (
						<>
							<ReceiptCard shown={shown} />
							<div className={css.row}>
								{editable && draft?.id === id && draft.base === revision && draft.problems?.length === 0 && (
									<button
										type="button"
										onClick={() => review({ id, base: revision, pages: draft.pages, name: draft.name })}
									>
										Review proposed changes
									</button>
								)}
								<button type="button" onClick={() => inspect(undefined)}>
									Close evidence
								</button>
							</div>
						</>
					)}
					{sharing && present && pages[page] && (
						<div className={css.row}>
							<input
								aria-label="Presentation note"
								placeholder="What should others look at?"
								maxLength={1000}
								value={note}
								onChange={(e) => write(e.target.value)}
							/>
							<select
								aria-label="Supporting evidence"
								value={receipt}
								onFocus={recent}
								onChange={(e) => pick(e.target.value)}
							>
								<option value="">No receipt</option>
								{choices.map((r) => (
									<option key={r.id} value={r.id}>
										{r.arc} · {r.key} · {new Date(r.at).toLocaleTimeString()} · {r.id.slice(-6)}
									</option>
								))}
							</select>
							<button type="button" className={css.primary} disabled={sending} onClick={share}>
								Show everyone
							</button>
							<button type="button" onClick={done}>
								Cancel
							</button>
						</div>
					)}
				</>
			)}
			{error && <div role="alert">{error}</div>}
		</section>
	);
}
