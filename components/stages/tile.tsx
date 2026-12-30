import { type Card, Stages } from "../../ui/work.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, list, onOpen }) => (
	<Stages {...options} {...said} cards={list<Card>()} onOpen={onOpen} />
));
