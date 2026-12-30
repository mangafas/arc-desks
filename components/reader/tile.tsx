import { Reader } from "../../ui/evidence.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ value: { documents, marks }, tile }) => (
	<Reader label={tile.title} documents={documents} {...(marks && { cites: marks })} />
));
