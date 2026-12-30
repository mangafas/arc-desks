import { obj, str } from "@earendil-works/pi-schema";
import { component } from "../spec.ts";

export default component()({
	data: str({ description: "Markdown" }),
	options: obj({}),

	whole: true,
	none: "",
	still: () => "text",
});
