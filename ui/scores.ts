import type { Format, Json } from "./types.ts";

export type Criterion = Format & {
	readonly id: string;
	readonly label: string;
	/** Which way is better. Left out, it is shown and does not count. */
	readonly better?: "low" | "high";
};
export type Choosing = {
	readonly options: readonly { readonly id: string; readonly label: string; readonly note?: string }[];
	readonly criteria: readonly Criterion[];
	readonly values: { readonly [option: string]: { readonly [criterion: string]: Json | undefined } | undefined };
};

/** Each option's score out of 100: its place between the worst and the best on each criterion, by weight. */
export function scores(
	{ options, criteria, values }: Choosing,
	weights: { readonly [criterion: string]: number | undefined },
): Map<string, number> {
	const counted = criteria.filter((c) => c.better);
	const whole = counted.reduce((all, c) => all + (weights[c.id] ?? 1), 0);
	return new Map(
		options.map((option) => {
			const score = counted.reduce((all, c) => {
				const every = options.map((o) => Number(values[o.id]?.[c.id] ?? Number.NaN)).filter(Number.isFinite);
				const [low, high] = [Math.min(...every), Math.max(...every)];
				const own = Number(values[option.id]?.[c.id] ?? Number.NaN);
				if (!Number.isFinite(own)) return all;
				const place = high === low ? 1 : (own - low) / (high - low);
				return all + (c.better === "low" && high !== low ? 1 - place : place) * (weights[c.id] ?? 1);
			}, 0);
			return [option.id, whole > 0 ? (score / whole) * 100 : 0];
		}),
	);
}
