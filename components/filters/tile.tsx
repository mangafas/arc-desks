import { FiltersTile } from "../../steer.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, steer }) => <FiltersTile {...options} {...steer} />);
