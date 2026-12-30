import type { CSSProperties } from "react";
import css from "./kit.module.css";

export type Tip = {
	readonly x: number;
	readonly y: number;
	readonly title: string;
	readonly says: readonly (readonly [string, string])[];
};

/** What a mark says when pointed at. It stands above the mark, or under it near the top. */
export function TipBox({ tip, width }: { readonly tip: Tip | undefined; readonly width: number }) {
	if (!tip) return null;
	return (
		<output
			className={css.tip}
			data-below={tip.y < 100 || undefined}
			style={{
				insetInlineStart: `${Math.min(Math.max(tip.x, 130), Math.max(130, width - 130))}px`,
				insetBlockStart: `${tip.y}px`,
			}}
		>
			<strong>{tip.title}</strong>
			{tip.says.map(([name, value]) => (
				<span key={name}>
					<span className={css.quiet}>{name}</span> {value}
				</span>
			))}
		</output>
	);
}

/** Handlers that show a tip while a mark is pointed at or focused. */
export const tells = (set: (tip: Tip | undefined) => void, tip: Tip) => ({
	onPointerEnter: () => set(tip),
	onPointerLeave: () => set(undefined),
	onFocus: () => set(tip),
	onBlur: () => set(undefined),
});

/** Makes a drawn mark a button. */
export const presses = (label: string, press: (() => void) | undefined) => ({
	"aria-label": label,
	...(press && {
		role: "button",
		tabIndex: 0,
		onClick: press,
		onKeyDown: (event: { key: string; preventDefault(): void }) => {
			if (event.key !== "Enter" && event.key !== " ") return;
			event.preventDefault();
			press();
		},
	}),
});

/** How strong a shade is, for `.shade` in more.module.css. `up` and `down` take different hues. */
export function shade(value: number, most: number, diverging = false, past = false) {
	// Where a few stand far above the rest, they alone have the last of the scale.
	const size = Math.abs(value);
	const t = most <= 0 ? 0 : past ? (size > most ? 1 : (size / most) * 0.8) : Math.min(1, size / most);
	return {
		"data-down": (diverging && value < 0) || undefined,
		// The ink turns where the other one reads better. That comes sooner in dark.
		"data-strong": t > 0.84 ? "full" : t > 0.72 ? "mid" : undefined,
		style: { "--t": `${Math.round(t * 88 + (t > 0 ? 6 : 0))}%` } as CSSProperties,
	};
}
