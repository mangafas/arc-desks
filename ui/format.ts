import type { Format, Json } from "./types.ts";

export const MINUS = "−";
const NOTHING = "–";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A number as a desk reads it: grouped, a true minus, and never a minus in front of a rounded zero. */
export function number(value: number, { digits = 0, signed = false }: Format = {}): string {
	const text = Math.abs(value).toLocaleString("en-GB", {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
	});
	const zero = !/[1-9]/.test(text);
	return `${zero ? "" : value < 0 ? MINUS : signed ? "+" : ""}${text}`;
}

/** Whether a value is drawn in red: below zero, unless its format says that is no bad thing. */
export const isRed = (value: unknown, { red = true }: Format = {}): boolean =>
	red && typeof value === "number" && value < 0;

/** `2026-12-08` as `8 Dec 2026`. */
export function day(value: string): string {
	const [year, month, date] = value.slice(0, 10).split("-");
	return `${Number(date)} ${MONTHS[Number(month) - 1]} ${year}`;
}

export function show(value: Json | undefined, format: Format = {}): string {
	if (value === null || value === undefined || value === "") return NOTHING;
	if (typeof value === "number") return number(value, format);
	if (format.kind === "date") return day(String(value));
	if (format.kind === "time") return `${day(String(value))}, ${String(value).slice(11, 16)}`;
	return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/** An axis tick: in full below ten thousand, short above. */
export function tick(value: number, step: number): string {
	const size = Math.abs(value);
	if (size >= 1e6) return `${value < 0 ? MINUS : ""}${Number((size / 1e6).toFixed(1))}m`;
	if (size >= 1e4) return `${value < 0 ? MINUS : ""}${Number((size / 1e3).toFixed(1))}k`;
	// As many decimals as the step has, so that 2.5 is never called 3.
	const digits = [0, 1, 2].find((d) => Math.abs(step * 10 ** d - Math.round(step * 10 ** d)) < 1e-6) ?? 3;
	return number(value, { digits });
}

const DAY = 86_400_000;
/** Steps between marked dates, as months and days (one of them 0), and about how many days each is. */
const STEPS = [
	{ days: 1, months: 0, about: 1 },
	{ days: 2, months: 0, about: 2 },
	{ days: 7, months: 0, about: 7 },
	{ days: 14, months: 0, about: 14 },
	...[1, 3, 6, 12, 24, 60, 120].map((months) => ({ days: 0, months, about: months * 30.5 })),
];
/** Dates to mark between two moments, about `count` of them, each with its name: days, weeks, months or years. */
export function dates(low: number, high: number, count = 5): (readonly [string, string])[] {
	const span = (high - low) / DAY;
	const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
	const { days, months } = STEPS.find(({ about }) => span / about <= count) ?? { days: 0, months: 240 };
	const out: (readonly [string, string])[] = [];
	const cursor = new Date(iso(low));
	if (months === 0) {
		// Weeks start on a Monday.
		if (days >= 7) cursor.setUTCDate(cursor.getUTCDate() + ((8 - cursor.getUTCDay()) % 7));
		if (cursor.getTime() < low) cursor.setUTCDate(cursor.getUTCDate() + 1);
		for (; cursor.getTime() <= high; cursor.setUTCDate(cursor.getUTCDate() + days))
			out.push([iso(cursor.getTime()), day(iso(cursor.getTime())).slice(0, -5)]);
		return out.length > 0 ? out : [[iso(low), day(iso(low)).slice(0, -5)]];
	}
	const every = months >= 12 ? months / 12 : 1;
	if (cursor.getUTCDate() > 1 || cursor.getTime() < low) cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
	while (cursor.getUTCMonth() % Math.min(12, months) > 0 || cursor.getUTCFullYear() % every > 0)
		cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
	for (; cursor.getTime() <= high; cursor.setUTCMonth(cursor.getUTCMonth() + months, 1)) {
		const at = iso(cursor.getTime());
		out.push([at, months >= 12 ? at.slice(0, 4) : day(at).slice(2)]);
	}
	return out;
}

/** Round ticks that cover `low` to `high`. */
export function ticks(low: number, high: number, count = 5): number[] {
	if (low === high) return ticks(low - 1, high + 1, count);
	const rough = (high - low) / count;
	const unit = 10 ** Math.floor(Math.log10(rough));
	const step = [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n >= rough * 0.999) ?? rough;
	const first = Math.floor(low / step + 1e-9);
	const last = Math.ceil(high / step - 1e-9);
	return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}

/** Rows in the stretches a line can be drawn through: it stops where a value is missing, and starts again after it. */
export function stretches<R>(rows: readonly R[], known: (row: R) => boolean): readonly (readonly R[])[] {
	const out: R[][] = [[]];
	for (const row of rows) {
		if (known(row)) out.at(-1)!.push(row);
		else if (out.at(-1)!.length > 0) out.push([]);
	}
	return out.filter((some) => some.length > 0);
}
