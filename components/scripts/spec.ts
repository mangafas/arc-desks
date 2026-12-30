import { arr, bool, int, map, nullable, obj, opt, type Static, str, unknown } from "@earendil-works/pi-schema";
import { component, one } from "../spec.ts";

const script = obj({
	id: str(),
	name: str(),
	meaning: str(),
	revision: int(),
	args: map(unknown()),
	by: str(),
	at: str(),
	/** The version that runs. */
	on: nullable(int()),
	state: one(["waiting", "on", "off", "declined"]),
	decidedBy: nullable(str()),
	decidedAt: nullable(str()),
});
export type Script = Static<typeof script>;

export default component()({
	data: arr(script),
	options: obj({ back: opt(bool({ description: "A way back to the desks" })) }),
	whole: true,
	writes: true,
	/** What was pressed, and what came of it, would be gone. */
	stays: true,
	still: () => "scripts",
});
