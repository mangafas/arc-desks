import { obj, opt, str } from "@earendil-works/pi-schema";
import { component, rows } from "../spec.ts";

export default component()({
	data: rows,
	options: obj({ hint: opt(str({ description: "Said in the empty box" })) }),

	turned: "narrows",
	misset: ({ set }) => (set.length === 1 ? undefined : "sets: words are one value, so they set one name"),
});
