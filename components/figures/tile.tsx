import { type Figure, Figures } from "../../ui/figures.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, list, onOpen }) => (
	<Figures {...options} {...said} items={list<Figure>()} onOpen={onOpen} />
));
