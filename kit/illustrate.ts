// Only installed templates can supply data. Each read starts without a model, a board or a second world.
import { readFileSync } from "node:fs";

const [, , arc, view] = process.argv;
if (!arc || !/^kit\.template\.[\w-]+$/.test(arc)) throw new Error("Unknown template");
const { illustrate } = await import(`./designs/${arc.slice(4)}/data.ts`);
process.stdout.write(JSON.stringify(illustrate(view, JSON.parse(readFileSync(0, "utf8")))));
