import { KeptQueue } from "../../doing.tsx";
import { Queue, type Waiting } from "../../ui/work.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options: { keeps, ...own }, said, list, onOpen, release, doing, ask }) => {
	const queue = { ...own, ...said, items: list<Waiting>(), onAnswer: release, onOpen };
	return keeps ? <KeptQueue {...queue} doing={doing} ask={ask} /> : <Queue {...queue} />;
});
