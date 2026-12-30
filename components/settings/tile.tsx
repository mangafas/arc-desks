import { PanelTile } from "../../panel.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, steer }) => <PanelTile {...options} {...steer} />);
