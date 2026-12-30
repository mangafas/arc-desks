import { useRef, useState } from "react";
import { Fit } from "./fit.tsx";
import { show } from "./format.ts";
import css from "./kit.module.css";
import { layers } from "./layers.ts";
import more from "./more.module.css";
import { State } from "./state.tsx";
import { type Tip, TipBox, tells } from "./tip.tsx";
import type { Format, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

export type FlowProps = Status & {
	readonly label: string;
	readonly links: readonly { readonly from: string; readonly to: string; readonly value: number }[];
	readonly value: Format;
	/** A heading for each column. */
	readonly stages?: readonly string[];
	readonly selected?: string | undefined;
	readonly onOpen?: ((id: string) => void) | undefined;
};
/** How an amount splits and joins on its way. Pointing at a part follows it both ways. */
export function Flow(props: FlowProps) {
	const { label, links, value, stages = [], onOpen } = props;
	const host = useRef<HTMLDivElement>(null);
	const { width, height } = useSize(host);
	const [over, setOver] = useState<string>();
	const [held, setHeld] = useState<string>();
	const [tip, setTip] = useState<Tip>();
	const ids = [...new Set(links.flatMap((l) => [l.from, l.to]))];
	const depth = layers(ids, links);
	const columns = [...Map.groupBy(ids, (id) => depth.get(id)!)].toSorted(([a], [b]) => a - b).map(([, some]) => some);
	const through = (id: string) => {
		const add = (end: "from" | "to") => links.filter((l) => l[end] === id).reduce((all, l) => all + l.value, 0);
		return Math.max(add("from"), add("to"));
	};
	const GAP = 10;
	const HEAD = 22;
	const scale = Math.min(
		...columns.map((c) => (height - HEAD - 8 - GAP * (c.length - 1)) / c.reduce((all, id) => all + through(id), 0)),
	);
	const place = new Map<string, { x: number; y: number; h: number }>();
	// Room for the names of the last column.
	const end = Math.min(150, width * 0.28);
	const room = (width - end - 10) / Math.max(1, columns.length - 1);
	columns.forEach((some, i) => {
		const tall = some.reduce((all, id) => all + through(id) * scale, 0) + GAP * (some.length - 1);
		let y = HEAD + (height - HEAD - 8 - tall) / 2;
		for (const id of some) {
			const h = through(id) * scale;
			place.set(id, { x: i * room, y, h });
			y += h + GAP;
		}
	});
	// Bands leave and arrive in the order of where they go, so that they cross less.
	const used = new Map<string, number>();
	const take = (key: string, thick: number) => {
		const at = used.get(key) ?? 0;
		used.set(key, at + thick);
		return at + thick / 2;
	};
	const bands = links
		.toSorted((a, b) => place.get(a.from)!.y - place.get(b.from)!.y || place.get(a.to)!.y - place.get(b.to)!.y)
		.map((link) => {
			const [a, b] = [place.get(link.from)!, place.get(link.to)!];
			const thick = link.value * scale;
			const [y1, y2] = [a.y + take(`${link.from}>`, thick), b.y + take(`>${link.to}`, thick)];
			const [x1, x2] = [a.x + 10, b.x];
			const middle = (x1 + x2) / 2;
			return {
				...link,
				thick,
				y: (y1 + y2) / 2,
				middle,
				d: `M${x1},${y1}C${middle},${y1} ${middle},${y2} ${x2},${y2}`,
			};
		});
	const focus = over ?? held;
	const lit = (from: string, to: string) => {
		if (!focus) return false;
		const walk = (start: string, a: "from" | "to", b: "from" | "to") => {
			const found = new Set([start]);
			for (const id of found) for (const l of links) if (l[a] === id) found.add(l[b]);
			return found;
		};
		const [down, up] = [walk(focus, "from", "to"), walk(focus, "to", "from")];
		return (down.has(from) && down.has(to)) || (up.has(from) && up.has(to));
	};
	const drawn = width > 0 && Number.isFinite(scale) && scale > 0;
	return (
		<State {...props} empty={links.length === 0 ? (props.empty ?? "Nothing flows.") : undefined}>
			<Fit>
				<div
					ref={host}
					className={`${more.plot} ${more.roomy}`}
					style={{ minInlineSize: `${columns.length * 100}px` }}
					data-kit="flow"
				>
					{drawn && (
						// biome-ignore lint/a11y/noSvgWithoutTitle: named by its label
						<svg width={width} height={height} aria-label={label}>
							{stages.map((stage, i) => (
								<text key={stage} x={i * room} y={12} className={css.axisName}>
									{stage}
								</text>
							))}
							{bands.map((band) => (
								<path
									key={`${band.from}>${band.to}`}
									d={band.d}
									strokeWidth={Math.max(1, band.thick)}
									className={`${more.band} ${lit(band.from, band.to) ? css.lit : ""} ${focus && !lit(band.from, band.to) ? css.faint : ""}`}
									{...tells(setTip, {
										x: band.middle,
										y: band.y - band.thick / 2,
										title: `${band.from} to ${band.to}`,
										says: [["Amount", `${show(band.value, value)} ${value.unit ?? ""}`]],
									})}
								/>
							))}
						</svg>
					)}
					{drawn &&
						ids.map((id) => {
							const { x, y, h } = place.get(id)!;
							return (
								<button
									key={id}
									type="button"
									className={more.stop}
									aria-pressed={held === id}
									style={{
										insetInlineStart: `${x}px`,
										insetBlockStart: `${y}px`,
										blockSize: `${Math.max(2, h)}px`,
									}}
									onPointerEnter={() => setOver(id)}
									onPointerLeave={() => setOver(undefined)}
									onFocus={() => setOver(id)}
									onBlur={() => setOver(undefined)}
									onClick={() => {
										setHeld(held === id ? undefined : id);
										onOpen?.(id);
									}}
								>
									<i />
									<span>
										{id} <small className={css.quiet}>{show(through(id), value)}</small>
									</span>
								</button>
							);
						})}
					<TipBox tip={tip} width={width} />
				</div>
			</Fit>
		</State>
	);
}
