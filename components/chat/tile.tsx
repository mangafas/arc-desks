import type { Run } from "../../arc/work.ts";
import { ChatTile } from "../../doing.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ list, doing }) => <ChatTile run={list<Run>()[0]} doing={doing} />);
