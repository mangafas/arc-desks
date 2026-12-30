import { arr, bool, obj, opt, str } from "@earendil-works/pi-schema";
import type { QueueProps } from "../../ui/work.tsx";
import { component, type Given } from "../spec.ts";

export default component<Omit<QueueProps, Given | "onAnswer" | "onBack"> & { readonly keeps?: boolean }>()({
	data: arr(
		obj(
			{
				id: str(),
				kind: str({ description: "A word or two for what sort of thing it is" }),
				title: str({ description: "What is wrong or wanted, in one line" }),
				note: opt(str()),
				from: opt(str()),
				urgent: opt(bool()),
			},
			{ open: true },
		),
	),
	options: obj({
		answers: opt(
			arr(obj({ id: str(), label: str(), key: str({ minLength: 1, maxLength: 1, description: "Not j, k or u" }) })),
		),
		keeps: opt(
			bool({
				description:
					"Saves each answer as a reply about the row’s id, and leaves out what has one. Not kept if left out",
			}),
		),
	}),

	room: () => "listed",
});
