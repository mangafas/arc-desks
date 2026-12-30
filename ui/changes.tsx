import { useState } from "react";
import { Choice } from "./controls.tsx";
import { diff } from "./diff.ts";
import { show } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import type { Format, Json, Open, Status } from "./types.ts";

export type Change = Omit<Format, "kind"> & {
	readonly id: string;
	/** What sort of change it is, in a word. */
	readonly kind: string;
	readonly title: string;
	/** What about it is different. */
	readonly field?: string;
	readonly before?: Json | undefined;
	readonly after?: Json | undefined;
	/** The heading it stands under. */
	readonly group?: string;
	readonly note?: string;
};
const reads = (value: Json | undefined, { digits, signed }: Change) =>
	show(value, { ...(digits !== undefined && { digits }), ...(signed && { signed }) });
const has = (value: Json | undefined) => value !== null && value !== undefined;
export type ChangesProps = Status & {
	readonly label: string;
	readonly items: readonly Change[];
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
/** What is different, from what to what, under headings of its own. */
export function Changes({ label, items, selected, onOpen, ...status }: ChangesProps) {
	return (
		<State {...status} empty={items.length === 0 ? (status.empty ?? "Nothing has changed.") : undefined}>
			<div className={css.whole} data-kit="changes">
				{[...Map.groupBy(items, (item) => item.group ?? "")].map(([group, some]) => (
					<section key={group} aria-label={group ? `${label}, ${group}` : label} className={more.changes}>
						{group && (
							<h3 className={css.heading}>
								{group} <span className={css.quiet}>{some.length}</span>
							</h3>
						)}
						{some.map((item) => (
							<button
								key={item.id}
								type="button"
								className={more.change}
								disabled={!onOpen}
								aria-pressed={onOpen ? selected === item.id : undefined}
								onClick={() => onOpen?.(item.id)}
							>
								<span className={css.quiet}>{item.kind}</span>
								<span>
									{item.title}
									{item.note && <span className={css.quiet}>{item.note}</span>}
								</span>
								<span className={more.end}>
									<span className={css.quiet}>{item.field}</span>
									{has(item.before) && <del>{reads(item.before, item)}</del>}{" "}
									{has(item.after) && <ins>{reads(item.after, item)}</ins>}{" "}
									<small className={css.quiet}>{item.unit}</small>
								</span>
							</button>
						))}
					</section>
				))}
			</div>
		</State>
	);
}

export type DiffProps = Status & {
	readonly label: string;
	readonly before: string;
	readonly after: string;
	/** What the two are called. */
	readonly names: readonly [string, string];
};
/** Two versions of some words: together, or side by side. */
export function Diff({ label, before, after, names, ...status }: DiffProps) {
	const [way, setWay] = useState("together");
	const lines = diff(before.split("\n"), after.split("\n"));
	// A line that went and one that came in its place are read as one line that changed.
	const pairs: { gone?: string; came?: string; same?: string }[] = [];
	for (let i = 0; i < lines.length; ) {
		if (lines[i]!.kind === "same") {
			pairs.push({ same: lines[i++]!.text });
			continue;
		}
		const run: typeof lines = [];
		while (lines[i] && lines[i]!.kind !== "same") run.push(lines[i++]!);
		const gone = run.filter((l) => l.kind === "gone");
		const came = run.filter((l) => l.kind === "new");
		for (let k = 0; k < Math.max(gone.length, came.length); k++)
			pairs.push({ ...(gone[k] && { gone: gone[k].text }), ...(came[k] && { came: came[k].text }) });
	}
	const words = (pair: { gone?: string; came?: string }, side: "gone" | "new") => {
		const own = side === "gone" ? pair.gone : pair.came;
		if (own === undefined) return null;
		if (pair.gone === undefined || pair.came === undefined)
			return side === "gone" ? <del>{own}</del> : <ins>{own}</ins>;
		return diff(pair.gone.split(/(\s+)/), pair.came.split(/(\s+)/))
			.filter((word) => word.kind === "same" || word.kind === side)
			.map((word, i) => {
				const Tag = word.kind === "same" ? "span" : side === "gone" ? "del" : "ins";
				// biome-ignore lint/suspicious/noArrayIndexKey: words in a fixed line
				return <Tag key={i}>{word.text}</Tag>;
			});
	};
	return (
		<State {...status} empty={before === after ? (status.empty ?? "The two are the same.") : undefined}>
			<div className={css.fill} data-kit="diff">
				<div className={more.legend}>
					<Choice
						label="Layout"
						value={way}
						onChange={setWay}
						options={[
							{ id: "together", label: "Together" },
							{ id: "beside", label: "Side by side" },
						]}
					/>
					<span className={css.quiet}>
						{names[0]} to {names[1]}
					</span>
				</div>
				<section className={more.diff} data-way={way} aria-label={label}>
					{pairs.map((pair, i) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: lines of a fixed text
						<div key={i}>
							{pair.same !== undefined ? (
								<>
									<p>{pair.same}</p>
									{way === "beside" && <p>{pair.same}</p>}
								</>
							) : (
								<>
									{(way === "beside" || pair.gone !== undefined) && (
										<p data-side={pair.gone === undefined ? undefined : "gone"}>{words(pair, "gone")}</p>
									)}
									{(way === "beside" || pair.came !== undefined) && (
										<p data-side={pair.came === undefined ? undefined : "new"}>{words(pair, "new")}</p>
									)}
								</>
							)}
						</div>
					))}
				</section>
			</div>
		</State>
	);
}
