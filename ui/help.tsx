import { type ReactNode, useId, useState } from "react";
import css from "./help.module.css";

/** A name that says what it means when pointed at or focused. Without a meaning it is only the name. */
export function Help({ says, children }: { readonly says?: string | undefined; readonly children: ReactNode }) {
	const id = useId();
	const [at, setAt] = useState<{ readonly x: number; readonly y: number; readonly up: boolean }>();
	if (!says) return children;
	// Fixed to the window, so that no tile it stands in cuts it off.
	const show = (event: { readonly currentTarget: HTMLElement }) => {
		const { left, top, bottom } = event.currentTarget.getBoundingClientRect();
		const up = bottom + 120 > innerHeight;
		setAt({ x: Math.max(8, Math.min(left, innerWidth - 292)), y: up ? innerHeight - top + 6 : bottom + 6, up });
	};
	const hide = () => setAt(undefined);
	return (
		<>
			<button
				type="button"
				className={css.name}
				aria-describedby={id}
				onPointerEnter={show}
				onPointerLeave={hide}
				onFocus={show}
				onBlur={hide}
			>
				{children}
			</button>
			<span
				id={id}
				role="tooltip"
				className={css.says}
				hidden={!at}
				style={at && { insetInlineStart: `${at.x}px`, [at.up ? "insetBlockEnd" : "insetBlockStart"]: `${at.y}px` }}
			>
				{says}
			</span>
		</>
	);
}
