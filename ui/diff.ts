export type Piece = { readonly text: string; readonly kind: "same" | "gone" | "new" };

/** The shortest way from one list to the other. */
export function diff(before: readonly string[], after: readonly string[]): Piece[] {
	const long = before.map(() => new Array<number>(after.length + 1).fill(0));
	long.push(new Array<number>(after.length + 1).fill(0));
	for (let i = before.length - 1; i >= 0; i--)
		for (let k = after.length - 1; k >= 0; k--)
			long[i]![k] = before[i] === after[k] ? long[i + 1]![k + 1]! + 1 : Math.max(long[i + 1]![k]!, long[i]![k + 1]!);
	const pieces: Piece[] = [];
	let [i, k] = [0, 0];
	while (i < before.length || k < after.length) {
		if (i < before.length && k < after.length && before[i] === after[k]) {
			pieces.push({ text: before[i]!, kind: "same" });
			i++;
			k++;
		} else if (k >= after.length || (i < before.length && long[i + 1]![k]! >= long[i]![k + 1]!))
			pieces.push({ text: before[i++]!, kind: "gone" });
		else pieces.push({ text: after[k++]!, kind: "new" });
	}
	return pieces;
}
