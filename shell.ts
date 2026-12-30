// What a page and the frame around it tell each other (areas.tsx). Without areas there is no frame, and a page has its own
// way back and its own agent button.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { createContext } from "react";
import type { Ask } from "./doing.tsx";

/** What the agent beside a page is asked about. */
export type Subject = {
	/** Its conversations are kept under this, so that they are here again next time. */
	readonly about: string;
	/** What is open, by the name people know. */
	readonly name: string;
	/** The rest of what is open, in words: the tab, what was picked. */
	readonly looking: readonly string[];
	/** Said to the agent under each new question. */
	readonly context: string;
	/** A private desk: its own session is the conversation, and nobody else reads it. */
	readonly room?: WorkspaceId | undefined;
	readonly ask?: Ask | undefined;
	/** The name of the saved desk that is open. */
	readonly desk?: string | undefined;
};

/** The panel of a page's settings (panel.tsx): none, its strip alone, or the whole of it. */
export type PanelState = "none" | "strip" | "open";
export type ShellSays = {
	readonly tell: (subject: Subject | undefined) => void;
	readonly panel: (now: PanelState) => void;
	/** The reader asked for the panel just now, so where there isn't room for both the agent makes way. */
	readonly asked: () => void;
	/** The agent was asked for last and there isn't room for both: the panel is its strip alone for now. */
	readonly yields: boolean;
};
export const Shell = createContext<ShellSays | undefined>(undefined);
