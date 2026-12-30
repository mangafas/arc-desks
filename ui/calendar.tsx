import { Button } from "@earendil-works/elanor-react";
import { useState } from "react";
import { Fit } from "./fit.tsx";
import { day, show } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import type { Event } from "./timeline.tsx";
import { shade } from "./tip.tsx";
import type { Format, Open, Status } from "./types.ts";

const DAY = 86_400_000;
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const iso = (at: number) => new Date(at).toISOString().slice(0, 10);
/** Monday is 0. */
const weekday = (date: string) => (new Date(date).getUTCDay() + 6) % 7;

export type MonthProps = Status & {
	readonly label: string;
	readonly events: readonly Event[];
	/** The day the data is from. It is marked, and its month opens. The first event's if left out. */
	readonly from?: string;
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
/** A month of dated things. Press a day for all of it, or a kind to leave it out. */
export function Month({ label, events, from, selected, onOpen, ...status }: MonthProps) {
	const start = (from ?? events.map((event) => event.date).toSorted()[0] ?? "2000-01-01").slice(0, 10);
	const [month, setMonth] = useState(start.slice(0, 7));
	const [picked, setPicked] = useState(start);
	const [out, setOut] = useState<ReadonlySet<string>>(new Set());
	const kinds = [...new Set(events.map((event) => event.kind))];
	const kept = events.filter((event) => !out.has(event.kind));
	const first = `${month}-01`;
	const corner = Date.parse(first) - weekday(first) * DAY;
	const turn = (by: number) => {
		const at = new Date(first);
		at.setUTCMonth(at.getUTCMonth() + by);
		setMonth(at.toISOString().slice(0, 7));
	};
	const on = kept.filter((event) => event.date.slice(0, 10) === picked);
	return (
		<State {...status} empty={events.length === 0 ? (status.empty ?? "Nothing is dated.") : undefined}>
			<div className={css.fill} data-kit="month">
				<div className={more.legend}>
					<Button hierarchy="secondary" density="compact" aria-label="Month before" onClick={() => turn(-1)}>
						‹
					</Button>
					<strong className={more.month}>{day(first).slice(2)}</strong>
					<Button hierarchy="secondary" density="compact" aria-label="Month after" onClick={() => turn(1)}>
						›
					</Button>
					{kinds.map((kind) => (
						<button
							key={kind}
							type="button"
							aria-pressed={!out.has(kind)}
							onClick={() => {
								const next = new Set(out);
								if (!next.delete(kind)) next.add(kind);
								setOut(next);
							}}
						>
							{kind}
						</button>
					))}
				</div>
				<div className={more.monthly}>
					<section className={more.days} aria-label={label}>
						{WEEK.map((name) => (
							<span key={name} className={css.quiet}>
								{name}
							</span>
						))}
						{Array.from({ length: 42 }, (_, i) => iso(corner + i * DAY)).map((date) => {
							const here = kept.filter((event) => event.date.slice(0, 10) === date);
							return (
								<button
									key={date}
									type="button"
									className={more.date}
									data-out={date.slice(0, 7) !== month || undefined}
									data-today={date === from?.slice(0, 10) || undefined}
									aria-pressed={picked === date}
									aria-label={`${day(date)}, ${here.length} things`}
									onClick={() => setPicked(date)}
								>
									<span>{Number(date.slice(8))}</span>
									{here.length > 0 && <span className={more.few}>{here.length}</span>}
									{here.slice(0, 2).map((event) => (
										<span key={event.id} className={more.entry}>
											{event.title}
										</span>
									))}
									{here.length > 2 && (
										<span className={`${css.quiet} ${more.entry}`}>{here.length - 2} more</span>
									)}
								</button>
							);
						})}
					</section>
					<section className={more.agenda} aria-label={day(picked)}>
						<h3 className={css.heading}>{day(picked)}</h3>
						{on.length === 0 && <p className={css.quiet}>Nothing falls on this day.</p>}
						{on.map((event) => (
							<button
								key={event.id}
								type="button"
								className={css.event}
								disabled={!onOpen}
								aria-current={selected === (event.ref ?? event.id) || undefined}
								onClick={() => onOpen?.(event.ref ?? event.id)}
							>
								<span>{event.title}</span>
								<span className={css.quiet}>{event.kind}</span>
							</button>
						))}
					</section>
				</div>
			</div>
		</State>
	);
}

export type ActivityProps = Status & {
	readonly label: string;
	readonly days: readonly { readonly date: string; readonly value: number }[];
	/** How a day's number reads. */
	readonly value: Format;
};
/** A square for every day, a column for every week: when there was much, when nothing, and which days aren't known. */
export function Activity({ label, days, value, ...status }: ActivityProps) {
	const [over, setOver] = useState<{ readonly date: string; readonly value: number }>();
	const most = Math.max(...days.map((d) => d.value), 0);
	const total = days.reduce((all, d) => all + d.value, 0);
	const first = days.map((d) => d.date.slice(0, 10)).toSorted()[0] ?? "2000-01-03";
	const monday = Date.parse(first) - weekday(first) * DAY;
	const unit = value.unit ? ` ${value.unit}` : "";
	return (
		<State {...status} empty={days.length === 0 ? (status.empty ?? "Nothing happened yet.") : undefined}>
			<div className={css.whole} data-kit="activity">
				<output className={css.quiet}>
					{over
						? `${day(over.date)}: ${show(over.value, value)}${unit}`
						: `${show(total, value)}${unit} since ${day(first)}`}
				</output>
				<Fit>
					<ol className={more.year} aria-label={label} onPointerLeave={() => setOver(undefined)}>
						{days.map((d) => {
							const tint = shade(d.value, most);
							const nth = Math.round((Date.parse(d.date.slice(0, 10)) - monday) / DAY);
							return (
								<li
									key={d.date}
									{...tint}
									className={more.shade}
									style={{
										...tint.style,
										gridRowStart: (nth % 7) + 1,
										gridColumnStart: Math.floor(nth / 7) + 1,
									}}
									aria-label={`${day(d.date)}: ${show(d.value, value)}${unit}`}
									onPointerEnter={() => setOver(d)}
								/>
							);
						})}
					</ol>
				</Fit>
			</div>
		</State>
	);
}
