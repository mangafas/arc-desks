// What a component's drawing is given. It asks nothing itself: the page asks, checks the answer, and hands it over.
import type { Schema, Static } from "@earendil-works/pi-schema";
import type { ReactNode } from "react";
import type { Ask, Doing, PressTile } from "../doing.tsx";
import type { Page, Tile } from "../kit/specs.ts";
import type { Start } from "../page.tsx";
import type { Held, Hold } from "../steer.tsx";
import type { Row } from "../ui/types.ts";
import type { Component } from "./spec.ts";

type OnOpen = ((id: string) => void) | undefined;
/** What the page has for every tile. */
export type Handed = {
	readonly tile: Tile;
	readonly value: unknown;
	readonly selected: string | undefined;
	/** What a press on one of these rows does, if anything. */
	readonly opens: (rows: readonly Row[]) => OnOpen;
	/** What a name in a column leads to. */
	readonly links: ((column: string, id: string) => void) | undefined;
	/** What the reader may do here; nothing in a pin, or where their role only reads. */
	readonly doing: Doing | undefined;
	readonly ask: Ask;
	/** What was answered is gone from the list. */
	readonly release: (id: string) => void;
	readonly held: Held;
	readonly hold: Hold;
	/** Draws a page inside of this one. */
	readonly inner: (
		page: Page,
		independent?: boolean | "active",
		tab?: string,
		view?: { start: Start; kept: (now: Start) => void; fetch: Ask; scoped: boolean },
	) => ReactNode;
	/** The tile's own ask, for one that waits to be pressed. */
	readonly press: Pick<Parameters<typeof PressTile>[0], "ask" | "question" | "leave">;
};
type Given<D, O> = Omit<Handed, "value" | "selected"> & {
	readonly value: D;
	readonly options: O;
	/** The tile's title, and the row that is pressed. */
	readonly said: { readonly label: string; readonly selected: string | undefined };
	/** The answer's rows, each with an id. None where the answer is no list. */
	readonly rows: readonly Row[];
	/** The same rows as the drawing wants them. */
	readonly list: <T>() => readonly T[];
	readonly onOpen: OnOpen;
	/** For what the reader turns. */
	readonly steer: {
		readonly label: string;
		readonly rows: readonly Row[];
		readonly sets: Readonly<Record<string, string>>;
		readonly held: Held;
		readonly hold: Hold;
	};
};
export type Draw = (handed: Handed) => ReactNode;

/** A component's drawing. `check` has said that the answer and the options are what `spec` takes. */
export const drawing =
	<D extends Schema, O extends Schema>(
		spec: Component<D, O>,
		draw: (given: Given<Static<D>, Static<O>>) => ReactNode,
	): Draw =>
	(handed) => {
		const { tile, value, selected, opens, held, hold } = handed;
		// A row without an id still needs one to be found by.
		const rows = (spec.whole ? [] : ((value ?? []) as readonly Row[])).map((row, i) =>
			row.id === undefined ? { ...row, id: String(i) } : row,
		);
		return draw({
			...handed,
			value: value as Static<D>,
			options: (tile.options ?? {}) as Static<O>,
			said: { label: tile.title, selected },
			rows,
			list: <T>() => rows as unknown as readonly T[],
			onOpen: opens(rows),
			steer: { label: tile.title, rows, sets: tile.sets ?? {}, held, hold },
		});
	};
