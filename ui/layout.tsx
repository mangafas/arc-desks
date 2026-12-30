import { Button, Tabs as ElanorTabs } from "@earendil-works/elanor-react";
import { type PointerEvent, type ReactNode, useEffect, useRef } from "react";
import { Pick } from "./grid.tsx";
import { Help } from "./help.tsx";
import css from "./kit.module.css";
import { useSize } from "./use-size.ts";

export type TabsProps = {
	readonly label: string;
	/** With a note on any of them they are wide, equal and numbered: the steps of one thing, each with how much is in it. */
	readonly tabs: readonly { readonly id: string; readonly label: string; readonly note?: string | undefined }[];
	readonly value: string;
	readonly onChange: (id: string) => void;
	readonly end?: ReactNode;
};
/** A row of tabs. What they show is the caller's. */
export function Tabs({ label, tabs, value, onChange, end }: TabsProps) {
	const row = useRef<HTMLDivElement>(null);
	const wide = tabs.some((tab) => tab.note !== undefined);
	// On a narrow screen the row scrolls, so bring the open tab into it. Only the row moves, never the page.
	// biome-ignore lint/correctness/useExhaustiveDependencies: moves when another tab opens
	useEffect(() => {
		const tab = row.current?.querySelector<HTMLElement>('[aria-selected="true"]');
		for (let at = tab?.parentElement; tab && at && row.current?.contains(at); at = at.parentElement) {
			if (at.scrollWidth <= at.clientWidth) continue;
			const [a, b] = [tab.getBoundingClientRect(), at.getBoundingClientRect()];
			at.scrollLeft += a.left + a.width / 2 - b.left - b.width / 2;
		}
	}, [value]);
	return (
		<div ref={row} className={css.tabs} data-kit="tabs" data-wide={wide || undefined}>
			<ElanorTabs.Root value={value} onValueChange={(id) => onChange(String(id))}>
				<ElanorTabs.List aria-label={label}>
					{tabs.map((tab, i) => (
						<ElanorTabs.Tab key={tab.id} value={tab.id}>
							{wide ? (
								<>
									<span className={css.counted}>
										{i + 1} {tab.label}
									</span>
									<small>{tab.note}</small>
								</>
							) : (
								tab.label
							)}
						</ElanorTabs.Tab>
					))}
					{!wide && <ElanorTabs.Indicator />}
				</ElanorTabs.List>
			</ElanorTabs.Root>
			{end}
		</div>
	);
}

export type Filter = { readonly id: string; readonly label: string; readonly options: readonly string[] };
export type FiltersProps = {
	readonly filters: readonly Filter[];
	readonly values: { readonly [filter: string]: string | undefined };
	readonly onChange: (values: { readonly [filter: string]: string | undefined }) => void;
	readonly children?: ReactNode;
};
/** One row of choices above everything they narrow. */
export function Filters({ filters, values, onChange, children }: FiltersProps) {
	const set = filters.some(({ id }) => values[id]);
	return (
		<section className={css.filters} aria-label="Filters" data-kit="filters">
			{filters.map(({ id, label, options }) => (
				<Pick
					key={id}
					label={label}
					value={values[id] ?? ""}
					options={[{ value: "", label: "All" }, ...options.map((value) => ({ value, label: value }))]}
					onPick={(value) => onChange({ ...values, [id]: value || undefined })}
				/>
			))}
			{set && (
				<Button hierarchy="tertiary" density="compact" onClick={() => onChange({})}>
					Clear
				</Button>
			)}
			{children}
		</section>
	);
}

export type SplitProps = {
	readonly children: ReactNode;
	/** What stands beside it; nothing leaves the whole width to `children`. */
	readonly side?: ReactNode;
	/** The side's share of the width, 0 to 1. */
	readonly share: number;
	readonly onShare: (share: number) => void;
	readonly onClose?: () => void;
};
/** Two parts and a divider to drag. Where there is no room for two, the side covers the rest. */
export function Split({ children, side, share, onShare, onClose }: SplitProps) {
	const host = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	const narrow = width > 0 && width < 720;
	const keep = (next: number) => onShare(Math.min(0.75, Math.max(0.25, next)));
	const drag = (event: PointerEvent) => {
		if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
		const { right, width: whole } = host.current!.getBoundingClientRect();
		keep((right - event.clientX) / whole);
	};
	return (
		<div ref={host} className={css.split} data-kit="split" data-narrow={narrow || undefined}>
			<div className={css.part} hidden={narrow && side !== undefined}>
				{children}
			</div>
			{side !== undefined && !narrow && (
				// biome-ignore lint/a11y/useSemanticElements: a divider that moves, which `hr` is not
				<div
					role="separator"
					aria-label="Resize"
					aria-orientation="vertical"
					aria-valuenow={Math.round(share * 100)}
					aria-valuemin={25}
					aria-valuemax={75}
					tabIndex={0}
					className={css.divider}
					onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
					onPointerMove={drag}
					onKeyDown={({ key }) => {
						if (key === "ArrowLeft") keep(share + 0.03);
						if (key === "ArrowRight") keep(share - 0.03);
					}}
				/>
			)}
			{side !== undefined && (
				<aside className={css.part} style={narrow ? undefined : { flex: `0 0 ${share * 100}%` }}>
					{narrow && onClose && (
						<Button hierarchy="tertiary" density="compact" className={css.back} onClick={onClose}>
							‹ Back
						</Button>
					)}
					{side}
				</aside>
			)}
		</div>
	);
}

export type PanelProps = {
	readonly title: string;
	/** What the title means: a tooltip on it. */
	readonly help?: string | undefined;
	readonly note?: string;
	/** Where the title leads. It is a link then. */
	readonly onTitle?: () => void;
	readonly actions?: ReactNode;
	readonly children: ReactNode;
};
/** A titled frame around one component. */
export function Panel({ title, help, note, onTitle, actions, children }: PanelProps) {
	return (
		<section className={css.panel} aria-label={title} data-kit="panel">
			<header>
				<h2 className={css.heading}>
					{onTitle ? (
						<button type="button" className={css.leads} title={help} onClick={onTitle}>
							{title}
						</button>
					) : (
						<Help says={help}>{title}</Help>
					)}
				</h2>
				{note && <p className={css.quiet}>{note}</p>}
				{actions && <div className={css.actions}>{actions}</div>}
			</header>
			{children}
		</section>
	);
}
