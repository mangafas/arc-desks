import { type RefObject, useLayoutEffect, useRef, useState } from "react";

/** An element's size as it is laid out, 0 by 0 before it is. The element may come later, as when its data is awaited. */
export function useSize(ref: RefObject<HTMLElement | null>): { width: number; height: number } {
	const [size, setSize] = useState({ width: 0, height: 0 });
	const watched = useRef<{ readonly element: HTMLElement; readonly watch: ResizeObserver }>(undefined);
	// After every render, as only then is it known whether the element is another one.
	useLayoutEffect(() => {
		const element = ref.current;
		if (watched.current?.element === element) return;
		watched.current?.watch.disconnect();
		watched.current = undefined;
		if (!element) return;
		const measure = () => {
			const { clientWidth: width, clientHeight: height } = element;
			setSize((was) => (was.width === width && was.height === height ? was : { width, height }));
		};
		measure();
		const watch = new ResizeObserver(measure);
		watch.observe(element);
		watched.current = { element, watch };
	});
	useLayoutEffect(
		() => () => {
			watched.current?.watch.disconnect();
			watched.current = undefined;
		},
		[],
	);
	return size;
}
