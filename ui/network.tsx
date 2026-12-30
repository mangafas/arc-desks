import { Button } from "@earendil-works/elanor-react";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import type { Link, Node } from "./graph.tsx";
import css from "./kit.module.css";
import { after, layers } from "./layers.ts";
import more from "./more.module.css";
import { State } from "./state.tsx";
import type { Open, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

export type NetworkProps = Status & {
	readonly label: string;
	readonly nodes: readonly (Node & { readonly changed?: boolean })[];
	readonly links: readonly Link[];
	/** What changed. Everything that rests on it is marked. */
	readonly changed?: readonly string[];
	readonly onChanged?: (ids: readonly string[]) => void;
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
const [WIDE, TALL, ACROSS, DOWN] = [172, 40, 232, 58];
/** Smaller than this it can’t be read. */
const LEAST = 0.6;

/** What rests on what: left to right, or as a list that says it in words where there is no room for that. Press something to say it changed, and see what no longer stands. */
export function Network(props: NetworkProps) {
	const { label, nodes, links, selected, onOpen } = props;
	const host = useRef<HTMLElement>(null);
	const [own, setOwn] = useState<readonly string[]>(() => nodes.filter((n) => n.changed).map((n) => n.id));
	const changed = props.changed ?? own;
	const [view, setView] = useState({ x: 0, y: 0, k: 1 });
	const held = useRef<{ x: number; y: number }>(undefined);
	const { width, height } = useSize(host);
	const place = useMemo(() => {
		const ids = nodes.map((node) => node.id);
		const depth = layers(ids, links);
		// What rests on nothing stands just before what first uses it, so that no line runs behind another box.
		for (const id of ids) {
			const next = links.filter((l) => l.from === id).map((l) => depth.get(l.to) ?? 1);
			if (depth.get(id) === 0 && next.length > 0) depth.set(id, Math.min(...next) - 1);
		}
		const at = new Map<string, { x: number; y: number }>();
		const columns = [...Map.groupBy(ids, (id) => depth.get(id)!)].toSorted(([a], [b]) => a - b);
		const most = Math.max(1, ...columns.map(([, some]) => some.length));
		for (const [i, some] of columns) {
			const pull = (id: string) => {
				const near = links.filter((l) => l.to === id).flatMap((l) => at.get(l.from)?.y ?? []);
				return near.length > 0 ? near.reduce((a, b) => a + b, 0) / near.length : 0;
			};
			const pad = ((most - some.length) * DOWN) / 2;
			some
				.map((id) => ({ id, pull: pull(id) }))
				.toSorted((a, b) => a.pull - b.pull)
				.forEach(({ id }, k) => {
					at.set(id, { x: i * ACROSS, y: pad + k * DOWN });
				});
		}
		return { at, columns, width: columns.length * ACROSS - (ACROSS - WIDE), height: most * DOWN };
	}, [nodes, links]);
	const down = width > 0 && place.width * LEAST > width - 24;
	const stale = after(changed, links);
	const zoom = (by: number) => setView((v) => ({ ...v, k: Math.min(1.8, Math.max(0.4, v.k * by)) }));
	const fit = () => {
		const { clientWidth: w, clientHeight: h } = host.current!;
		const k = Math.max(LEAST, Math.min(1.2, (w - 24) / place.width, (h - 24) / place.height));
		setView({ x: Math.max(12, (w - place.width * k) / 2), y: (h - place.height * k) / 2, k });
	};
	const need = down ? 0 : place.height * Math.min(1, (width - 24) / place.width) + 26;
	// biome-ignore lint/correctness/useExhaustiveDependencies: fits when there is another place or another drawing
	useEffect(() => {
		if (width > 0 && !down) fit();
	}, [width, height, place, down]);
	const set = (ids: readonly string[]) => {
		setOwn(ids);
		props.onChanged?.(ids);
	};
	const press = (id: string) => {
		set(changed.includes(id) ? changed.filter((other) => other !== id) : [...changed, id]);
		onOpen?.(id);
	};
	const stateOf = (id: string) => (changed.includes(id) ? "changed" : stale.has(id) ? "stale" : undefined);
	const SAID = { changed: ", changed", stale: ", reopen" };
	const nameOf = new Map(nodes.map((node) => [node.id, node]));
	return (
		<State {...props} empty={nodes.length === 0 ? (props.empty ?? "Nothing rests on anything.") : undefined}>
			<div className={css.fill} data-kit="network">
				<div className={more.legend}>
					{!down && (
						<>
							<Button hierarchy="secondary" density="compact" aria-label="Closer" onClick={() => zoom(1.25)}>
								+
							</Button>
							<Button hierarchy="secondary" density="compact" aria-label="Further" onClick={() => zoom(0.8)}>
								−
							</Button>
							<Button hierarchy="secondary" density="compact" onClick={fit}>
								Fit
							</Button>
						</>
					)}
					{changed.length > 0 && (
						<Button hierarchy="tertiary" density="compact" onClick={() => set([])}>
							Clear
						</Button>
					)}
					<output className={css.quiet}>
						{changed.length === 0
							? "Press something to say it changed"
							: `${changed.length} changed. ${stale.size} no longer stand, ${nodes.length - changed.length - stale.size} do`}
					</output>
				</div>
				<section
					ref={host}
					aria-label={label}
					className={more.field}
					data-down={down || undefined}
					style={{ "--need": `${need}px` } as CSSProperties}
					onPointerDown={(event) => {
						if (down) return;
						if ((event.target as Element).closest("button")) return;
						event.currentTarget.setPointerCapture(event.pointerId);
						held.current = { x: event.clientX - view.x, y: event.clientY - view.y };
					}}
					onPointerMove={(event) => {
						if (!held.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
						setView({ ...view, x: event.clientX - held.current.x, y: event.clientY - held.current.y });
					}}
					onPointerUp={() => {
						held.current = undefined;
					}}
				>
					{down ? (
						<ol className={more.told}>
							{place.columns.flatMap(([, some]) =>
								some
									.toSorted((a, b) => place.at.get(a)!.y - place.at.get(b)!.y)
									.map((id) => {
										const state = stateOf(id);
										const on = links.filter((l) => l.to === id).map((l) => nameOf.get(l.from)?.label);
										return (
											<li key={id}>
												<button
													type="button"
													className={more.thing}
													data-state={state}
													aria-pressed={state === "changed"}
													aria-current={selected === id || undefined}
													onClick={() => press(id)}
												>
													<span>{nameOf.get(id)?.label}</span>
													<small className={css.quiet}>
														{nameOf.get(id)?.kind}
														{on.length > 0 && `, rests on ${on.join(", ")}`}
														{state && SAID[state]}
													</small>
												</button>
											</li>
										);
									}),
							)}
						</ol>
					) : (
						<div
							style={{
								transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
								transformOrigin: "0 0",
							}}
						>
							<svg width={place.width} height={place.height} aria-hidden="true">
								{links.map((link) => {
									const [a, b] = [place.at.get(link.from), place.at.get(link.to)];
									if (!a || !b) return null;
									const [x1, y1, x2, y2] = [a.x + WIDE, a.y + TALL / 2, b.x, b.y + TALL / 2];
									const bend = `${x1 + 36},${y1} ${x2 - 36},${y2}`;
									const hit = changed.includes(link.from) || stale.has(link.from);
									return (
										<path
											key={`${link.from}>${link.to}`}
											d={`M${x1},${y1}C${bend} ${x2},${y2}`}
											className={`${css.link} ${hit ? more.broken : ""}`}
										/>
									);
								})}
							</svg>
							{nodes.map((node) => {
								const { x, y } = place.at.get(node.id)!;
								const state = stateOf(node.id);
								return (
									<button
										key={node.id}
										type="button"
										className={more.thing}
										title={node.label}
										data-state={state}
										aria-pressed={state === "changed"}
										aria-current={selected === node.id || undefined}
										style={{
											insetInlineStart: `${x}px`,
											insetBlockStart: `${y}px`,
											inlineSize: `${WIDE}px`,
											blockSize: `${TALL}px`,
										}}
										onClick={() => press(node.id)}
									>
										<span className={css.cut}>{node.label}</span>
										<small className={css.quiet}>
											{node.kind}
											{state && SAID[state]}
										</small>
									</button>
								);
							})}
						</div>
					)}
				</section>
			</div>
		</State>
	);
}
