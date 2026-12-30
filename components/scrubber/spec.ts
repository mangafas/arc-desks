import { arr, obj, str } from "@earendil-works/pi-schema";
import { component } from "../spec.ts";

export default component()({
	data: arr(obj({ id: str(), label: str({ minLength: 1 }) }, { open: true }), {
		description: "One object per stop, in order. Before them all stands “All”, which sets nothing",
	}),
	options: obj({}),

	turned: "narrows",
});
