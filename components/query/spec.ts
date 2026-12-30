import { arr, obj, opt, str } from "@earendil-works/pi-schema";
import { component, label, rows } from "../spec.ts";

export default component()({
	data: rows,
	options: obj({
		queries: opt(
			arr(obj({ label, source: str({ minLength: 1 }) }), { description: "Queries to start from, by name" }),
		),
	}),

	room: () => "listed",
	still: () => "query",
	misset: ({ asks }) => (asks ? undefined : "ask: a query runs on an arc and a key of type sqlite"),
});
