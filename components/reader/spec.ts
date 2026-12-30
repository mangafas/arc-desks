import { arr, int, obj, opt, str } from "@earendil-works/pi-schema";
import type { Cite, ReaderProps } from "../../ui/evidence.tsx";
import { component, type Given } from "../spec.ts";

export default component<
	Omit<ReaderProps, Given | "documents" | "cites">,
	{ documents: ReaderProps["documents"]; marks?: readonly Cite[] }
>()({
	data: obj({
		documents: arr(
			obj({
				id: str(),
				title: str({ minLength: 1 }),
				note: opt(str()),
				lines: arr(str(), { description: "A line or a paragraph each" }),
			}),
		),
		marks: opt(
			arr(
				obj({
					doc: str({ description: "The id of a document" }),
					from: int({ minimum: 1, description: "A line. The first is 1" }),
					to: int({ minimum: 1 }),
				}),
				{ description: "The passages to mark. It opens on the first" },
			),
		),
	}),
	options: obj({}),

	room: () => "listed",
	whole: true,
	pressed: ({ documents }) => documents,
	still: () => "reader",
	untrue(_, __, { value }) {
		const { documents, marks = [] } = value as {
			documents: ReaderProps["documents"];
			marks?: { doc: string; from: number; to: number }[];
		};
		const lost = marks.find(({ doc, from, to }) => {
			const lines = documents.find((d) => d.id === doc)?.lines.length ?? 0;
			return from > to || to > lines;
		});
		return lost && `marks: "${lost.doc}" has no lines ${lost.from} to ${lost.to}`;
	},
});
