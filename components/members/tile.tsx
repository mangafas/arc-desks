import { Members } from "../../ui/members.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options: { opens: _, ...own }, said, rows, onOpen, links }) => (
	<Members {...own} {...said} rows={rows} onOpen={onOpen} onGroup={links && ((id: string) => links(own.group, id))} />
));
