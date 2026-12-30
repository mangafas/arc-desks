// Where the world is. A checkout serves the folder `ARC_WORLD` names, or its own. A copy installed from a release has
// `arc/serve.mjs`, and keeps its world in this Roam's data folder: an update replaces the plugin's folder, all of it.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pluginFile } from "@earendil-works/chord/plugins";

/** What runs Arc: built, with core in it, in a release; the source in a checkout. */
export function arcProgram(): { file: string; released: boolean } {
	const built = pluginFile("arc/serve.mjs");
	return existsSync(built) ? { file: built, released: true } : { file: pluginFile("arc/serve.ts"), released: false };
}

export function worldPlace(dataDir: string): string | undefined {
	return process.env.ARC_WORLD ?? (arcProgram().released ? join(dataDir, "arc") : undefined);
}
