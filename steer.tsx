// What a reader turns to steer a page: filters, a line of stops, levers, and the settings of a calculation. Each shows what the page holds, and holds
// a new value once the reader has stopped, as every value held is asked for.
import { useEffect, useRef, useState } from "react";
import type { Options } from "./components/index.ts";
import css from "./ui/cells.module.css";
import { type Lever, Levers, type LeversProps, Scrubber, type Setting, Settings } from "./ui/controls.tsx";
import { Filters } from "./ui/layout.tsx";
import { State } from "./ui/state.tsx";
import type { Json, Row } from "./ui/types.ts";

export type Held = Readonly<Record<string, unknown>>;
/** `called` is what a reader calls each value, where that is not the value itself. */
export type Hold = (values: Held, called?: Readonly<Record<string, string>>) => void;
type Steer = {
	readonly label: string;
	readonly rows: readonly Row[];
	readonly sets: Readonly<Record<string, string>>;
	readonly held: Held;
	readonly hold: Hold;
};
/** Milliseconds without a move after which a value is meant. */
export const STILL = 350;
/** How long a stop stays while it plays: long enough for an answer. */
const PACE = 1500;

/** What the reader has moved to and the page doesn't hold yet. */
export function useDraft<T>(hold: (value: T) => void) {
	const [draft, setDraft] = useState<{ readonly value: T }>();
	const last = useRef(hold);
	last.current = hold;
	useEffect(() => {
		if (!draft) return;
		const timer = setTimeout(() => {
			last.current(draft.value);
			setDraft(undefined);
		}, STILL);
		return () => clearTimeout(timer);
	}, [draft]);
	return [draft?.value, (value: T) => setDraft({ value })] as const;
}

export function FiltersTile({ rows, sets, held, hold, filters }: Steer & Options["filters"]) {
	const names = Object.entries(sets);
	const nameOf = (column: string) => names.find(([, c]) => c === column)![0];
	const known = (column: string) => [
		...new Set(rows.map((row) => row[column]).filter((v) => v !== null && v !== undefined)),
	];
	const said = (value: unknown) => (value === null || value === undefined ? undefined : String(value));
	return (
		<State empty={rows.length === 0 ? "Nothing to choose from." : undefined}>
			<Filters
				filters={filters.map(({ id, label }) => ({ id, label, options: known(id).map(String) }))}
				values={Object.fromEntries(filters.map(({ id }) => [id, said(held[nameOf(id)])]))}
				onChange={(values) =>
					hold(
						Object.fromEntries(
							// As it is in the answer: a year stays a number.
							names.map(([name, column]) => [
								name,
								known(column).find((v: Json) => String(v) === values[column]) ?? null,
							]),
						),
					)
				}
			/>
		</State>
	);
}

/** Words of a reader's own. They are held once the reader has stopped, or at once on Enter; none are no words, `null`. */
export function WordsTile({ label, rows, sets, held, hold, hint }: Steer & Options["words"]) {
	const [[name, column]] = Object.entries(sets) as [[string, string]];
	const now = held[name] === null || held[name] === undefined ? "" : String(held[name]);
	const say = (words: string) => hold({ [name]: words.trim() || null });
	const [draft, type] = useDraft<string>(say);
	return (
		<search className={css.words} data-kit="words">
			<input
				type="search"
				aria-label={label}
				placeholder={hint}
				value={draft ?? now}
				onChange={(event) => type(event.currentTarget.value)}
				onKeyDown={(event) => event.key === "Enter" && say(event.currentTarget.value)}
			/>
			{rows.map((row) => {
				const words = String(row[column]);
				return (
					<button
						key={words}
						type="button"
						aria-pressed={now === words}
						onClick={() => say(now === words ? "" : words)}
					>
						{words}
					</button>
				);
			})}
		</search>
	);
}

export function ScrubberTile({ label, rows, sets, held, hold }: Steer) {
	const names = Object.entries(sets);
	const [draft, move] = useDraft<number>((index) => {
		const row = rows[index - 1];
		hold(
			Object.fromEntries(names.map(([name, column]) => [name, row?.[column] ?? null])),
			Object.fromEntries(names.map(([name]) => [name, String(row?.label)])),
		);
	});
	const at = rows.findIndex((row) => names.every(([name, column]) => held[name] === row[column]));
	return (
		<State empty={rows.length === 0 ? "There are no stops." : undefined}>
			<Scrubber
				label={label}
				stops={["All", ...rows.map((row) => String(row.label))]}
				value={draft ?? at + 1}
				onChange={move}
				pace={PACE}
			/>
		</State>
	);
}

export function LeversTile({ label, rows, sets, held, hold, presets }: Steer & Options["levers"]) {
	const levers = rows as unknown as readonly Lever[];
	const names = Object.entries(sets);
	const [draft, move] = useDraft<{ readonly [lever: string]: number | undefined }>((values) =>
		hold(Object.fromEntries(names.map(([name, lever]) => [name, values[lever] ?? null]))),
	);
	const now = Object.fromEntries(
		names.flatMap(([name, lever]) => (typeof held[name] === "number" ? [[lever, held[name]]] : [])),
	);
	return (
		<State empty={levers.length === 0 ? "There is nothing to turn." : undefined}>
			<Levers
				label={label}
				levers={levers}
				values={draft ?? now}
				onChange={move}
				{...(presets && { presets: presets as NonNullable<LeversProps["presets"]> })}
			/>
		</State>
	);
}

export function SettingsTile({ label, rows, sets, held, hold, presets }: Steer & Options["settings"]) {
	const settings = rows as unknown as readonly Setting[];
	const names = Object.entries(sets);
	const [draft, move] = useDraft<Readonly<Record<string, unknown>>>((values) =>
		hold(
			Object.fromEntries(names.map(([name, setting]) => [name, values[setting] ?? null])),
			// A choice is called what the reader picked, not what the key takes.
			Object.fromEntries(
				names.flatMap(([name, setting]) => {
					const picked = settings
						.find(({ id }) => id === setting)
						?.options?.find(({ id }) => id === values[setting]);
					return picked ? [[name, picked.label]] : [];
				}),
			),
		),
	);
	const now = Object.fromEntries(names.map(([name, setting]) => [setting, held[name] ?? null]));
	return (
		<State empty={settings.length === 0 ? "There is nothing to set." : undefined}>
			<Settings
				label={label}
				settings={settings}
				values={draft ?? now}
				onChange={move}
				{...(presets && { presets })}
			/>
		</State>
	);
}
