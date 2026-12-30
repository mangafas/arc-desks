import { useRef } from "react";
import { dates, day } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import type { Open, Status } from "./types.ts";
import { useSize } from "./use-size.ts";

export type Event = {
	readonly id: string;
	readonly date: string;
	readonly kind: string;
	readonly title: string;
	readonly note?: string;
	readonly urgent?: boolean;
	/** What it opens; its own `id` if left out. */
	readonly ref?: string;
};
export type TimelineProps = Status & {
	readonly label: string;
	readonly events: readonly Event[];
	/** The day the data is from. It is marked, and each date says how far from it it is. */
	readonly from?: string;
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};

function Strip({ label, events, from, selected }: TimelineProps) {
	const host = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	const kinds = [...new Set(events.map((event) => event.kind))];
	const times = events.map((event) => Date.parse(event.date));
	const now = from ? [Date.parse(from)] : [];
	const start = Math.min(...now, ...times);
	const end = Math.max(...now, ...times);
	const letters = Math.max(0, ...kinds.map((kind) => kind.length));
	const left = Math.min(width * 0.4, Math.max(60, letters * 6.6 + 14));
	const fits = Math.floor((left - 10) / 6.4);
	const at = (date: string) => left + ((Date.parse(date) - start) / (end - start || 1)) * (width - left - 12);
	const lane = 22;
	const foot = kinds.length * lane;
	const marks = dates(start, end, Math.max(2, Math.round((width - left) / 110)));
	return (
		<div ref={host} className={css.strip}>
			{width > 0 && (
				<svg width={width} height={foot + 22} role="img" aria-label={`${label}, by kind`}>
					{marks.map(([date, name]) => (
						<g key={date}>
							<line x1={at(date)} x2={at(date)} y1={0} y2={foot} className={css.rule} />
							{(!from || Math.abs(at(date) - at(from)) > 70) && (
								<text x={Math.min(at(date), width - 22)} y={foot + 15} textAnchor="middle" className={css.axis}>
									{name}
								</text>
							)}
						</g>
					))}
					{kinds.map((kind, i) => (
						<g key={kind}>
							<text x={0} y={i * lane + 15} className={css.axis}>
								<title>{kind}</title>
								{kind.length > fits ? `${kind.slice(0, fits - 1)}…` : kind}
							</text>
							<line x1={left} x2={width - 12} y1={i * lane + 11} y2={i * lane + 11} className={css.rule} />
							{events
								.filter((event) => event.kind === kind)
								.map((event) => (
									<rect
										key={event.id}
										x={at(event.date) - 1.5}
										y={i * lane + 4}
										width={3}
										height={14}
										className={
											selected && selected !== (event.ref ?? event.id)
												? css.rest
												: event.urgent
													? more.failed
													: css.one
										}
									/>
								))}
						</g>
					))}
					{from && (
						<g>
							<line x1={at(from)} x2={at(from)} y1={0} y2={foot} className={css.zero} />
							<text
								x={Math.min(Math.max(at(from), left + 30), width - 36)}
								y={foot + 15}
								textAnchor="middle"
								className={css.value}
							>
								{day(from)}
							</text>
						</g>
					)}
				</svg>
			)}
		</div>
	);
}

/** `in 3 days`, counted from the day the data is from. */
const away = (date: string, from: string) => {
	const days = Math.round((Date.parse(date.slice(0, 10)) - Date.parse(from.slice(0, 10))) / 86_400_000);
	const said = `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"}`;
	return days === 0 ? "today" : days > 0 ? `in ${said}` : `${said} ago`;
};

/** Dated events: a strip with a lane per kind, and the list under it. */
export function Timeline(props: TimelineProps) {
	const { label, events, from, selected, onOpen } = props;
	return (
		<State {...props} empty={events.length === 0 ? (props.empty ?? "Nothing is coming up.") : undefined}>
			<div className={css.timeline} data-kit="timeline">
				<Strip {...props} />
				<ol className={css.days} aria-label={label}>
					{[...Map.groupBy(events, (event) => event.date)].map(([date, on]) => (
						<li key={date}>
							<time dateTime={date}>
								{day(date)}
								{from && <small className={css.quiet}>{away(date, from)}</small>}
							</time>
							<ul>
								{on.map((event) => {
									const id = event.ref ?? event.id;
									return (
										<li key={event.id}>
											<button
												type="button"
												className={css.event}
												disabled={!onOpen}
												aria-current={selected === id || undefined}
												onClick={() => onOpen?.(id)}
											>
												<span>
													{event.title}
													{event.note && <small className={css.quiet}>{event.note}</small>}
												</span>
												<span className={event.urgent ? css.negative : css.quiet}>{event.kind}</span>
											</button>
										</li>
									);
								})}
							</ul>
						</li>
					))}
				</ol>
			</div>
		</State>
	);
}
