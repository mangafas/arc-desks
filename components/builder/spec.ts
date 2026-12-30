import { arr, int, map, obj, str } from "@earendil-works/pi-schema";
import { component } from "../spec.ts";

export default component()({
	data: obj({ desks: arr(obj({ id: str(), name: str(), revision: int(), at: str() })), designs: map(str()) }),
	options: obj({}),
	whole: true,
	still: () => "builder",
});
