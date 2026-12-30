import { useMemo, useRef, useState } from "react";
import { Fit } from "./fit.tsx";
import css from "./kit.module.css";
import { State } from "./state.tsx";
import type { Open, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

export type Node = { readonly id: string; readonly label: string; readonly kind: string };
export type Link = { readonly from: string; readonly to: string; readonly weight?: number };
export type GraphProps = Status & {
	readonly label: string;
	/** Kinds become columns, in the order they first appear. */
	readonly nodes: readonly Node[];
	readonly links: readonly Link[];
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};

/** Things and their links, a column per kind. Pointing at one leaves only what it reaches. */
export function Graph(props: GraphProps) {
	return (
		<State {...props} empty={props.nodes.length === 0 ? (props.empty ?? "Nothing is linked.") : undefined}>
			<Drawing {...props} />
		</State>
	);
}

function Drawing({ label, nodes, links, selected, onOpen }: GraphProps) {
	const host = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	const [over, setOver] = useState<string>();
	const kinds = [...new Set(nodes.map((node) => node.kind))];
	const tallest = Math.max(1, ...kinds.map((kind) => nodes.filter((node) => node.kind === kind).length));
	const height = tallest * 26 + 34;
	const most = Math.max(1, ...links.map((link) => link.weight ?? 1));

	const places = useMemo(() => {
		const at = new Map<string, number>();
		for (const kind of new Set(nodes.map((node) => node.kind))) {
			// Beside what they link to in the column before, so that links cross less.
			const pull = (id: string) => {
				const near = links.filter((l) => l.to === id).flatMap((l) => at.get(l.from) ?? []);
				return near.length ? near.reduce((a, b) => a + b, 0) / near.length : 0;
			};
			const column = nodes
				.filter((node) => node.kind === kind)
				.map((node) => ({ id: node.id, pull: pull(node.id) }));
			const step = (height - 34) / column.length;
			column
				.sort((a, b) => a.pull - b.pull)
				.forEach(({ id }, i) => {
					at.set(id, 30 + (i + 0.5) * step);
				});
		}
		return at;
	}, [nodes, links, height]);

	const focus = over ?? selected;
	const near = useMemo(() => {
		if (!focus || !places.has(focus)) return undefined;
		const reach = (from: "from" | "to", to: "from" | "to") => {
			const found = new Set([focus]);
			for (const id of found) for (const link of links) if (link[from] === id) found.add(link[to]);
			return found;
		};
		return new Set([...reach("from", "to"), ...reach("to", "from")]);
	}, [focus, links, places]);

	const wide = [0.42, 0.2, 0.2];
	const gap = width * (kinds.length === 3 ? 0.09 : 0.12);
	const columns = kinds.map((_, i) => {
		const share = kinds.length === 3 ? wide : kinds.map(() => (1 - 0.12 * (kinds.length - 1)) / kinds.length);
		return { x: share.slice(0, i).reduce((a, b) => a + b * width + gap, 0), width: share[i]! * width };
	});
	const columnOf = (id: string) => columns[kinds.indexOf(nodes.find((node) => node.id === id)?.kind ?? "")];
	return (
		<section className={css.whole} aria-label={label} data-kit="graph">
			<Fit>
				<div ref={host} className={css.graph} style={{ blockSize: `${height}px` }}>
					{width > 0 && (
						<svg width={width} height={height} aria-hidden="true">
							{links.map((link) => {
								const [from, to] = [columnOf(link.from), columnOf(link.to)];
								if (!from || !to) return null;
								const [x1, x2] = [from.x + from.width, to.x];
								const [y1, y2] = [places.get(link.from)!, places.get(link.to)!];
								const lit = near?.has(link.from) && near.has(link.to);
								return (
									<path
										key={`${link.from}>${link.to}`}
										d={`M${x1},${y1}C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`}
										className={`${css.link} ${near && !lit ? css.faint : ""} ${lit ? css.lit : ""}`}
										style={{ strokeWidth: `${1 + ((link.weight ?? 1) / most) * 7}px` }}
									/>
								);
							})}
						</svg>
					)}
					{width > 0 &&
						kinds.map((kind, i) => (
							<span
								key={kind}
								className={`${css.kind} ${css.quiet}`}
								style={{ insetInlineStart: `${columns[i]!.x}px` }}
							>
								{kind}
							</span>
						))}
					{width > 0 &&
						nodes.map((node) => {
							const column = columnOf(node.id)!;
							return (
								<button
									key={node.id}
									type="button"
									title={node.label}
									className={`${css.node} ${near && !near.has(node.id) ? css.faint : ""}`}
									aria-pressed={selected === node.id}
									style={{
										insetInlineStart: `${column.x}px`,
										inlineSize: `${column.width}px`,
										insetBlockStart: `${places.get(node.id)! - 11}px`,
									}}
									onPointerEnter={() => setOver(node.id)}
									onPointerLeave={() => setOver(undefined)}
									onFocus={() => setOver(node.id)}
									onBlur={() => setOver(undefined)}
									onClick={() => onOpen?.(node.id)}
								>
									{node.label}
								</button>
							);
						})}
				</div>
			</Fit>
		</section>
	);
}
