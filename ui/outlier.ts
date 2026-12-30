/** The amount where a scale of shades should end: the largest, or the one below a few that stand far above the rest. */
export function shadeEnd(amounts: readonly number[]): number {
	const sizes = amounts.map(Math.abs).toSorted((a, b) => b - a);
	const few = Math.max(1, Math.floor(sizes.length / 10));
	let end = 0;
	if (sizes.length >= 5) for (let n = 1; n <= few; n++) if (sizes[n]! > 0 && sizes[n - 1]! > sizes[n]! * 2.5) end = n;
	return sizes[end] ?? 0;
}
