import { Text } from "../../ui/text.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ value }) => <Text text={String(value ?? "")} />);
