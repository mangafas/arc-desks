// Things to turn: one of a few, a place along a line, levers with a number each, and the settings of a calculation.
import { Button, SegmentedControl } from "@earendil-works/elanor-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { day, show } from "./format.ts";
import { Help } from "./help.tsx";
import css from "./kit.module.css";
import more from "./more.module.css";
import type { Format } from "./types.ts";

export type ChoiceProps = {
	readonly label: string;
	readonly options: readonly { readonly id: string; readonly label: string }[];
	readonly value: string;
	readonly onChange: (id: string) => void;
};
/** One of a few, all in sight. */
export function Choice({ label, options, value, onChange }: ChoiceProps) {
	return (
		<SegmentedControl.Root
			aria-label={label}
			density="compact"
			className={more.choice}
			value={[value]}
			onValueChange={([next]) => next && onChange(next)}
		>
			{options.map((option) => (
				<SegmentedControl.Item key={option.id} value={option.id}>
					{option.label}
				</SegmentedControl.Item>
			))}
		</SegmentedControl.Root>
	);
}

export type ScrubberProps = {
	readonly label: string;
	/** What each stop is called, in order. */
	readonly stops: readonly string[];
	readonly value: number;
	readonly onChange: (index: number) => void;
	/** Milliseconds a stop lasts while it plays. */
	readonly pace?: number;
};
/** Moves along a line of stops, by hand or by itself. */
export function Scrubber({ label, stops, value, onChange, pace = 90 }: ScrubberProps) {
	const [playing, setPlaying] = useState(false);
	const last = stops.length - 1;
	useEffect(() => {
		if (!playing) return;
		if (value >= last) return setPlaying(false);
		const timer = setTimeout(() => onChange(value + 1), pace);
		return () => clearTimeout(timer);
	}, [playing, value, last, pace, onChange]);
	return (
		<div className={more.scrubber} data-kit="scrubber">
			<Button
				hierarchy="secondary"
				density="compact"
				onClick={() => {
					if (!playing && value >= last) onChange(0);
					setPlaying(!playing);
				}}
			>
				{playing ? "Pause" : "Play"}
			</Button>
			<input
				type="range"
				aria-label={label}
				aria-valuetext={stops[value]}
				min={0}
				max={Math.max(0, last)}
				value={value}
				onChange={(event) => {
					setPlaying(false);
					onChange(Number(event.currentTarget.value));
				}}
			/>
			<output className={more.end}>{stops[value]}</output>
		</div>
	);
}

export type Lever = Format & {
	readonly id: string;
	readonly label: string;
	readonly min: number;
	readonly max: number;
	readonly step?: number;
	/** Where it stands when nobody has touched it. */
	readonly start: number;
};
export type LeversProps = {
	readonly label: string;
	readonly levers: readonly Lever[];
	readonly values: { readonly [lever: string]: number | undefined };
	readonly onChange: (values: { readonly [lever: string]: number | undefined }) => void;
	/** Settings to jump to. */
	readonly presets?: readonly { readonly label: string; readonly values: LeversProps["values"] }[];
};
/** Numbers to push, for what follows from them. */
export function Levers({ label, levers, values, onChange, presets = [] }: LeversProps) {
	return (
		<section className={more.levers} aria-label={label} data-kit="levers">
			{levers.map((lever) => {
				const value = values[lever.id] ?? lever.start;
				return (
					<label key={lever.id}>
						<span className={more.pair}>
							<span className={css.quiet}>{lever.label}</span>
							<span>
								{show(value, lever)} <small className={css.quiet}>{lever.unit}</small>
							</span>
						</span>
						<input
							type="range"
							min={lever.min}
							max={lever.max}
							step={lever.step ?? 1}
							value={value}
							onChange={(event) => onChange({ ...values, [lever.id]: Number(event.currentTarget.value) })}
						/>
					</label>
				);
			})}
			<div className={more.legend}>
				{presets.map((preset) => (
					<button
						key={preset.label}
						type="button"
						aria-pressed={levers.every((l) => (values[l.id] ?? l.start) === (preset.values[l.id] ?? l.start))}
						onClick={() => onChange(preset.values)}
					>
						{preset.label}
					</button>
				))}
				<button type="button" onClick={() => onChange({})}>
					Reset
				</button>
			</div>
		</section>
	);
}

export type Setting = {
	readonly id: string;
	readonly label: string;
	readonly kind: "number" | "choice" | "date" | "switch" | "text";
	/** What holds when nobody has touched it. `null` where a number or a date is left to the calculation. */
	readonly start?: unknown;
	/** What an empty number or date means, in a word or two. */
	readonly hint?: string;
	readonly help?: string;
	readonly min?: number;
	readonly max?: number;
	readonly step?: number;
	/** What a reader sees is this many times the value: 100 for a share said in percent. */
	readonly scale?: number;
	readonly unit?: string;
	readonly digits?: number;
	/** The first and the last date that can be chosen. */
	readonly from?: string;
	readonly to?: string;
	readonly options?: readonly { readonly id: string; readonly label: string }[];
	/** The settings that belong together, by a name people know. A page's panel has one entry for each. */
	readonly category?: string;
	/** Values people often take, as buttons under a number. */
	readonly common?: readonly number[];
};
export type Told = { readonly [setting: string]: unknown };
export type SettingsProps = {
	readonly label: string;
	readonly settings: readonly Setting[];
	/** What the reader chose. What is missing or `null` stands at its start. */
	readonly values: Told;
	readonly onChange: (values: Told) => void;
	/** Named sets of values. What one leaves out goes back to its start. */
	readonly presets?: readonly { readonly label: string; readonly values: Told }[];
};
const near = (value: number, digits: number) => Number(value.toFixed(digits + 6));
type Put = (value: unknown) => void;

/** A choice that is no longer offered is none, and what nobody touched stands at its start. */
export const standing = (setting: Setting, values: Told): unknown => {
	const { id, kind, options = [], start = null } = setting;
	const said = kind === "choice" && !options.some((option) => option.id === values[id]) ? null : values[id];
	return said ?? start;
};
export const isMoved = (setting: Setting, values: Told) => standing(setting, values) !== (setting.start ?? null);
/** All values with one of them changed. What stands at its start again is nobody's any more. */
export const putting = (setting: Setting, values: Told, value: unknown): Told => ({
	...values,
	[setting.id]: value === (setting.start ?? null) ? null : value,
});
/** A value as a reader says it. */
export function saying({ kind, options = [], scale = 1, digits = 0, unit, hint }: Setting, value: unknown): string {
	if (value === null || value === undefined) return hint ?? "–";
	if (kind === "choice") return options.find(({ id }) => id === value)?.label ?? String(value);
	if (kind === "switch") return value ? "Yes" : "No";
	if (kind === "date") return day(String(value));
	if (kind === "text") return String(value);
	return `${show(near(Number(value) * scale, digits), { digits })}${unit ? ` ${unit}` : ""}`;
}

/** Something to type. It counts as soon as it can be meant, and what can't be is said beside the box and changes nothing. */
function Typed({ setting, value, onChange }: { setting: Setting; value: unknown; onChange: Put }) {
	const { kind, scale = 1, digits = 0, min, max, step = 1, from, to, hint, label } = setting;
	const words = (one: unknown) =>
		one === null || one === undefined ? "" : kind === "number" ? (Number(one) * scale).toFixed(digits) : String(one);
	const number = (text: string) => near(Number(Number(text).toFixed(digits)) / scale, digits);
	const [low, high] = [min ?? -Infinity, max ?? Infinity];
	/** The nearest that is allowed. Nothing for an empty box. */
	const meant = (text: string): unknown => {
		if (text.trim() === "") return null;
		if (kind === "text") return text.trim();
		if (kind === "date") return from && text < from ? from : to && text > to ? to : text;
		return Math.min(high, Math.max(low, number(text)));
	};
	const said = words(value);
	const [text, setText] = useState(said);
	const box = useRef<HTMLInputElement>(null);
	const wrong =
		text !== "" &&
		(kind === "number"
			? !(number(text) >= low && number(text) <= high)
			: kind === "date" && ((from !== undefined && text < from) || (to !== undefined && text > to)));
	// Changed elsewhere, such as by a reset. Half a number stays as it is typed.
	// biome-ignore lint/correctness/useExhaustiveDependencies: follows the value alone
	useEffect(() => {
		if (box.current !== document.activeElement || meant(text) !== value) setText(said);
	}, [said]);
	const type = (next: string) => {
		setText(next);
		const mean = meant(next);
		if (next === "" || (kind === "number" && mean !== number(next)) || (kind === "date" && mean !== next)) return;
		if (mean !== value) onChange(mean);
	};
	/** Left: what can't be meant becomes the nearest that can, and an empty box means "you decide" where it may. */
	const leave = () => {
		const mean = meant(text);
		if (mean === null && kind !== "text" && setting.start !== null && setting.start !== undefined) {
			setText(said);
			return onChange(null);
		}
		setText(words(mean));
		if (mean !== value) onChange(mean);
	};
	const range =
		kind === "number" ? `${words(min)} to ${words(max)}` : [from && `from ${from}`, to && `to ${to}`].join(" ");
	return (
		<>
			<input
				ref={box}
				type={kind}
				aria-label={label}
				aria-invalid={wrong || undefined}
				value={text}
				placeholder={hint}
				{...(kind === "text"
					? { maxLength: 200 }
					: kind === "date"
						? { min: from, max: to }
						: { min: words(min), max: words(max), step: near(step * scale, digits) })}
				onChange={(event) => type(event.currentTarget.value)}
				onBlur={leave}
				onKeyDown={(event) => event.key === "Enter" && leave()}
			/>
			{wrong && <output className={more.range}>{range}</output>}
		</>
	);
}

/** Past this many, a choice is found by typing. */
const MANY = 12;
function Chosen({ setting, value, onChange }: { setting: Setting; value: unknown; onChange: Put }) {
	const { label, options = [] } = setting;
	const list = useId();
	const name = options.find(({ id }) => id === value)?.label ?? "";
	const [text, setText] = useState(name);
	useEffect(() => setText(name), [name]);
	if (options.length <= MANY)
		return (
			<select aria-label={label} value={String(value)} onChange={(event) => onChange(event.currentTarget.value)}>
				{options.map((option) => (
					<option key={option.id} value={option.id}>
						{option.label}
					</option>
				))}
			</select>
		);
	return (
		<>
			<input
				type="text"
				aria-label={label}
				list={list}
				value={text}
				onFocus={(event) => event.currentTarget.select()}
				onChange={(event) => {
					const next = event.currentTarget.value;
					setText(next);
					const found = options.find((option) => option.label === next);
					if (found) onChange(found.id);
				}}
				onBlur={() => setText(name)}
			/>
			<datalist id={list}>
				{options.map((option) => (
					<option key={option.id} value={option.label} />
				))}
			</datalist>
		</>
	);
}

/** One setting: its name, where it is changed, its unit, and the values people often take. */
export function Field(props: {
	readonly setting: Setting;
	readonly value: unknown;
	readonly moved: boolean;
	readonly onChange: Put;
	readonly children?: ReactNode;
}) {
	const { setting, value, moved, onChange, children } = props;
	const { kind, unit, scale = 1, digits = 0, common = [] } = setting;
	return (
		<div className={more.dial} data-moved={moved || undefined} data-kind={kind} data-arc-setting={setting.id}>
			<span className={more.asked}>
				<Help says={setting.help}>{setting.label}</Help>
			</span>
			<span className={more.typed}>
				{(kind === "number" || kind === "date" || kind === "text") && (
					<Typed setting={setting} value={value} onChange={onChange} />
				)}
				{kind === "choice" && <Chosen setting={setting} value={value} onChange={onChange} />}
				{kind === "switch" && (
					<label className={more.switched}>
						<input
							type="checkbox"
							aria-label={setting.label}
							checked={value === true}
							onChange={(event) => onChange(event.currentTarget.checked)}
						/>
						{value === true ? "Yes" : "No"}
					</label>
				)}
				{unit && <small className={css.quiet}>{unit}</small>}
			</span>
			{common.length > 0 && (
				<span className={more.common}>
					{common.map((one) => (
						<button key={one} type="button" aria-pressed={one === value} onClick={() => onChange(one)}>
							{show(near(one * scale, digits), { digits })}
						</button>
					))}
				</span>
			)}
			{children}
		</div>
	);
}

/** What a calculation can be told, each with what it takes when nobody says. */
export function Settings({ label, settings, values, onChange, presets = [] }: SettingsProps) {
	const moved = settings.filter((setting) => isMoved(setting, values));
	const stands = (preset: Told) =>
		settings.every((setting) => standing(setting, values) === standing(setting, preset));
	return (
		<section className={more.settings} aria-label={label} data-kit="settings">
			{presets.length > 0 && (
				<div className={more.legend}>
					{[{ label: "Usual", values: {} }, ...presets].map((preset) => (
						<button
							key={preset.label}
							type="button"
							aria-pressed={stands(preset.values)}
							onClick={() => onChange(preset.values)}
						>
							{preset.label}
						</button>
					))}
				</div>
			)}
			<div className={more.dials}>
				{settings.map((setting) => (
					<Field
						key={setting.id}
						setting={setting}
						value={standing(setting, values)}
						moved={moved.includes(setting)}
						onChange={(next) => onChange(putting(setting, values, next))}
					/>
				))}
			</div>
			{moved.length > 0 && (
				<Button hierarchy="tertiary" density="compact" onClick={() => onChange({})}>
					Reset {moved.length === 1 ? "the one change" : `${moved.length} changes`}
				</Button>
			)}
		</section>
	);
}
