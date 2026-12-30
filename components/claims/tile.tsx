import { type Claim, Claims } from "../../ui/evidence.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, said, list, onOpen }) => (
	<Claims {...options} {...said} claims={list<Claim>()} onOpen={onOpen} />
));
