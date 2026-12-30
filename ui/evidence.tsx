import { useEffect, useRef, useState } from "react";
import { Choice } from "./controls.tsx";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import type { Open, Status } from "./types.ts";
import { type Word, word } from "./words.ts";

export type Cite = { readonly doc: string; readonly from: number; readonly to: number };
export type Claim = {
	readonly id: string;
	readonly title: string;
	readonly state: string;
	readonly note?: string;
};
export type ClaimsProps = Status & {
	readonly label: string;
	readonly claims: readonly Claim[];
	/** What the states are called, and how each is drawn. */
	readonly states?: readonly Word[];
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
/** What is said to be so, and whether it holds. */
export function Claims({ label, claims, states = [], selected, onOpen, ...status }: ClaimsProps) {
	const [only, setOnly] = useState("all");
	const shown = claims.filter((claim) => only === "all" || claim.state === only);
	return (
		<State {...status} empty={claims.length === 0 ? (status.empty ?? "Nothing is claimed.") : undefined}>
			<div className={css.fill} data-kit="claims">
				<div className={more.legend}>
					<Choice
						label="Show"
						value={only}
						onChange={setOnly}
						options={[
							{ id: "all", label: `All ${claims.length}` },
							...states.map(({ id, label: name = id }) => ({
								id,
								label: `${name} ${claims.filter((claim) => claim.state === id).length}`,
							})),
						]}
					/>
				</div>
				<ul className={more.claims} aria-label={label}>
					{shown.map((claim) => (
						<li key={claim.id}>
							<button
								type="button"
								className={more.ask}
								disabled={!onOpen}
								aria-current={selected === claim.id || undefined}
								onClick={() => onOpen?.(claim.id)}
							>
								<span className={more.pair}>
									<span className={css.heading}>{claim.title}</span>
									<span className={more.verdict} data-look={word(states, claim.state).look}>
										{word(states, claim.state).label}
									</span>
								</span>
								{claim.note && <span className={css.quiet}>{claim.note}</span>}
							</button>
						</li>
					))}
					{shown.length === 0 && <li className={css.state}>None.</li>}
				</ul>
			</div>
		</State>
	);
}

export type ReaderProps = Status & {
	readonly label: string;
	readonly documents: readonly {
		readonly id: string;
		readonly title: string;
		readonly note?: string;
		readonly lines: readonly string[];
	}[];
	/** The passages in question, by line, the first being 1. */
	readonly cites?: readonly Cite[];
};
/** The words themselves, a passage marked where something rests on it. */
export function Reader({ label, documents, cites = [], ...status }: ReaderProps) {
	const cited = cites[0]?.doc;
	const [picked, setPicked] = useState<string>();
	const marked = useRef<HTMLLIElement>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new passage turns to its own document
	useEffect(() => {
		setPicked(undefined);
		marked.current?.scrollIntoView({ block: "nearest" });
	}, [cites]);
	const open = documents.find((doc) => doc.id === (picked ?? cited)) ?? documents[0];
	const here = cites.filter((cite) => cite.doc === open?.id);
	return (
		<State {...status} empty={open ? undefined : (status.empty ?? "No document is here.")}>
			{open && (
				<article className={css.fill} aria-label={label} data-kit="reader">
					<div className={more.legend}>
						{documents.map((doc) => (
							<button
								key={doc.id}
								type="button"
								aria-pressed={doc.id === open.id}
								onClick={() => setPicked(doc.id)}
							>
								{doc.title}
							</button>
						))}
					</div>
					{open.note && <p className={css.quiet}>{open.note}</p>}
					<ol className={more.lines}>
						{open.lines.map((line, i) => {
							const on = here.some((cite) => i + 1 >= cite.from && i + 1 <= cite.to);
							return (
								// biome-ignore lint/suspicious/noArrayIndexKey: a line is its place
								<li key={i} ref={on && i + 1 === here[0]?.from ? marked : undefined}>
									{on ? <mark>{line}</mark> : line}
								</li>
							);
						})}
					</ol>
				</article>
			)}
		</State>
	);
}
