import { arr, obj, opt, str } from "@earendil-works/pi-schema";
import type { ClaimsProps } from "../../ui/evidence.tsx";
import { byState, component, type Given, states } from "../spec.ts";

export default component<Omit<ClaimsProps, Given | "claims">, ClaimsProps["claims"]>()({
	data: arr(obj({ id: str(), title: str({ minLength: 1 }), state: str(), note: opt(str()) }, { open: true }), {
		description: "One object per statement, in order",
	}),
	options: obj({ states }),

	room: () => "listed",
	worded: byState,
});
