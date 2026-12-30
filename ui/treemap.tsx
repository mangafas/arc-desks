import { Button } from "@earendil-works/elanor-react";
import { useRef, useState } from "react";
import { show } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { squarify } from "./squarify.ts";
import { State } from "./state.tsx";
import { shade, type Tip, TipBox, tells } from "./tip.tsx";
import type { Format, Open, Row, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

type Measure = Format & { readonly id: string; readonly label: string };
export type TreemapProps = Status & {
	readonly label: string;
	readonly rows: readonly Row[];
	readonly name: string;
	/** The column whose values become boxes to go into. */
	readonly group: string;
	readonly size: Measure;
	/** What the shade says: one hue above zero, the other below. */
	readonly tone?: Measure;
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};

/** Parts of a whole by area, inside their groups. Pressing a group's name goes into it. */
export function Treemap(props: TreemapProps) {
	const { label, name, group, size, tone, selected, onOpen } = props;
	const host = useRef<HTMLElement>(null);
	const { width, height } = useSize(host);
	const [inside, setInside] = useState<string>();
	const [tip, setTip] = useState<Tip>();
	const known = props.rows.filter((row) => Number(row[size.id]) > 0);
	// A filter may take away the group that is open.
	const within = known.some((row) => row[group] === inside) ? inside : undefined;
	const rows = within ? known.filter((row) => row[group] === within) : known;
	const amount = (row: Row) => Number(row[size.id]);
	const total = (some: readonly Row[]) => some.reduce((all, row) => all + amount(row), 0);
	const all = total(rows);
	const most = tone ? Math.max(...known.map((row) => Math.abs(Number(row[tone.id] ?? 0)))) : 0;
	const groups = [...Map.groupBy(rows, (row) => String(row[group]))];
	const HEAD = 20;
	const boxes = squarify(
		groups.map(([, some]) => total(some)),
		{ x: 0, y: 0, w: width, h: height },
	);
	return (
		<State {...props} empty={known.length === 0 ? (props.empty ?? "Nothing to divide.") : undefined}>
			<div className={css.fill} data-kit="treemap">
				<div className={more.crumbs}>
					{within ? (
						<Button hierarchy="tertiary" density="compact" onClick={() => setInside(undefined)}>
							‹ All
						</Button>
					) : null}
					<span className={css.quiet}>
						{within ?? "Everything"}: {show(all, size)} {size.unit}
						{tone && `. Shade: ${tone.label.toLowerCase()}, blue up and red down`}
					</span>
				</div>
				<section ref={host} className={more.tree} aria-label={label}>
					{groups.map(([title, some], i) => {
						const box = boxes[i]!;
						const headed = box.h > HEAD + 14 && box.w > 40;
						const inner = squarify(some.map(amount), {
							x: box.x,
							y: box.y + (headed ? HEAD : 0),
							w: box.w,
							h: box.h - (headed ? HEAD : 0),
						});
						return (
							<div key={title}>
								{headed && (
									<button
										type="button"
										className={more.branch}
										disabled={within !== undefined}
										style={{
											insetInlineStart: `${box.x}px`,
											insetBlockStart: `${box.y}px`,
											inlineSize: `${box.w}px`,
										}}
										onClick={() => {
											setTip(undefined);
											setInside(title);
										}}
									>
										{title} <span className={css.quiet}>{Math.round((total(some) / all) * 100)}%</span>
									</button>
								)}
								{some.map((row, k) => {
									const { x, y, w, h } = inner[k]!;
									const id = String(row.id);
									const said = String(row[name]);
									const tint = shade(tone ? Number(row[tone.id] ?? 0) : 1, tone ? most : 2, true);
									return (
										<button
											key={id}
											type="button"
											{...tint}
											className={`${more.shade} ${more.leaf}`}
											aria-label={`${said}, ${show(amount(row), size)} ${size.unit ?? ""}`}
											aria-pressed={selected === id}
											style={{
												...tint.style,
												insetInlineStart: `${x + 1}px`,
												insetBlockStart: `${y + 1}px`,
												inlineSize: `${Math.max(0, w - 2)}px`,
												blockSize: `${Math.max(0, h - 2)}px`,
											}}
											{...tells(setTip, {
												x: x + w / 2,
												y,
												title: said,
												says: [size, ...(tone ? [tone] : [])].map((m) => [
													m.label,
													`${show(row[m.id], m)} ${m.unit ?? ""}`,
												]),
											})}
											onClick={() => onOpen?.(id)}
										>
											{w > 54 && h > 20 && <span>{said}</span>}
											{w > 54 && h > 38 && <span>{show(amount(row), size)}</span>}
										</button>
									);
								})}
							</div>
						);
					})}
					<TipBox tip={tip} width={width} />
				</section>
			</div>
		</State>
	);
}
