// An answer in the component its tile names.

import type { Handed } from "./components/tile.ts";
import { TILES } from "./components/tiles.ts";

/** `fits` has said that the answer and the options are what the component takes. */
export const Drawn = (handed: Handed) => TILES[handed.tile.component](handed);
