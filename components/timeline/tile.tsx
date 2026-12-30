import { type Event, Timeline } from "../../ui/timeline.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options: { today }, said, rows, list, onOpen }) => {
	const from = today && rows[0]?.[today];
	return <Timeline {...said} events={list<Event>()} {...(typeof from === "string" && { from })} onOpen={onOpen} />;
});
