import { bool, obj, opt, unsafe } from "@earendil-works/pi-schema";
import { component } from "../spec.ts";

export default component()({
	data: unsafe<unknown>({
		type: "object",
		required: ["title"],
		properties: { title: { type: "string" }, tiles: { type: "array" }, tabs: { type: "array" } },
		anyOf: [{ required: ["tiles"] }, { required: ["tabs"] }],
		description: "A page. Its tiles share this page's selections unless inspect is on.",
	}),
	options: obj({
		inspect: opt(
			bool({ description: "Try a page independently, including tabs, with temporary changes to tile options" }),
		),
	}),
	whole: true,
	stays: true,
	still: () => "part",
});
