import { arr, bool, num, obj, opt, str } from "@earendil-works/pi-schema";
import type { NetworkProps } from "../../ui/network.tsx";
import { component, type Given } from "../spec.ts";

export default component<Omit<NetworkProps, Given | "changed" | "onChanged">>()({
	data: obj({
		nodes: arr(obj({ id: str(), label: str(), kind: str(), changed: opt(bool()) }, { open: true })),
		links: arr(obj({ from: str(), to: str(), weight: opt(num()) }, { open: true }), {
			description: "`to` rests on `from`. Both are ids of nodes",
		}),
	}),
	options: obj({}),

	whole: true,
	pressed: ({ nodes }) => nodes,
	untrue(rows, _, { value }) {
		const ids = new Set(rows.map((row) => row.id));
		const loose = (value as { links: { from: string; to: string }[] }).links
			.flatMap((link) => [link.from, link.to])
			.filter((end) => !ids.has(end));
		return loose.length > 0
			? `links name nodes that aren’t there: ${[...new Set(loose)].slice(0, 5).join(", ")}`
			: undefined;
	},
});
