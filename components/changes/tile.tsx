import { type Change, Changes } from "../../ui/changes.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ said, list, onOpen }) => <Changes {...said} items={list<Change>()} onOpen={onOpen} />);
