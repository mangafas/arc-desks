import { obj, str } from "@earendil-works/pi-schema";
import type { DiffProps } from "../../ui/changes.tsx";
import { component, type Given, pair } from "../spec.ts";

export default component<Omit<DiffProps, Given | "before" | "after">>()({
	data: obj({ before: str(), after: str() }, { description: "Two whole texts. They are compared line by line" }),
	options: obj({ names: pair("What the two are called") }),

	room: () => "listed",
	whole: true,
	still: () => "diff",
});
