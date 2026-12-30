import { statSync } from "node:fs";
import { join } from "node:path";

// External writers touch this file after committing. Sample once before returning
// so a first commit immediately after subscription cannot become the baseline.
export function followBacking(world: string | undefined, changed: () => void, interval = 5000) {
	if (!world) return () => {};
	const marker = join(world, "data", "changed");
	const stamp = () => statSync(marker, { bigint: true, throwIfNoEntry: false })?.mtimeNs;
	let previous = stamp();
	const timer = setInterval(() => {
		const current = stamp();
		if (current === previous) return;
		previous = current;
		if (current !== undefined) changed();
	}, interval).unref();
	return () => clearInterval(timer);
}
