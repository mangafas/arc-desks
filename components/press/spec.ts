import { bool, obj, opt, str, unsafe } from "@earendil-works/pi-schema";
import { component } from "../spec.ts";

export default component()({
	data: unsafe<{ readonly said?: string } | null>({
		type: ["object", "null"],
		description: "Asked when pressed, not before. `said` in the answer is told to the reader; the rest is for `sets`",
	}),
	options: obj({
		label: str({ minLength: 1, description: "What the button says it does: Add to the page" }),
		after: opt(str({ minLength: 1, description: "With opensPage: the link shown once it is done" })),
		risky: opt(bool({ description: "Takes something away: the reader is asked first whether they mean it" })),
		warns: opt(str({ minLength: 1, description: "With risky: what will be gone, said before it is done" })),
	}),

	whole: true,
	waits: true,
	writes: true,
	misset: ({ asks }) => (asks ? undefined : "ask: say what is asked when it is pressed"),
});
