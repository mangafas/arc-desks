import { arr, obj, opt, str } from "@earendil-works/pi-schema";
import { component } from "../spec.ts";

export default component()({
	data: arr(obj({ id: str(), about: str(), by: str(), who: str(), at: str() }, { open: true }), {
		description: "Replies as `work workReplies` answers them",
	}),
	options: obj({ hint: opt(str({ description: "Said in the empty box" })) }),

	writes: true,
	about: true,
	still: () => "reply",
	misset: ({ about }) => (about === undefined ? "about: a reply is about something. Say what" : undefined),
});
