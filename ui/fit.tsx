import { type ReactNode, useLayoutEffect, useRef } from "react";
import css from "./kit.module.css";
import { useSize } from "./use-size.ts";

/** What is inside at the size it needs, zoomed out until its place is wide enough. It never scrolls sideways. */
export function Fit({ children }: { readonly children: ReactNode }) {
	const host = useRef<HTMLDivElement>(null);
	const inside = useRef<HTMLDivElement>(null);
	const { width } = useSize(host);
	// After every render, as what is inside may need more or less than before. Nothing is painted in between.
	useLayoutEffect(() => {
		const element = inside.current;
		if (!element || width === 0) return;
		element.style.zoom = "1";
		const need = element.scrollWidth;
		const scale = need > width ? Math.floor((width / need) * 1000) / 1000 : 1;
		element.style.zoom = String(scale);
		element.dataset.kitScale = String(scale);
	});
	return (
		<div ref={host} className={css.fit}>
			<div ref={inside}>{children}</div>
		</div>
	);
}
