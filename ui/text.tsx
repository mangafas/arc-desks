import { Markdown } from "@earendil-works/elanor-markdown/react";
import { emphasis, TAGS } from "./emphasis.ts";
import css from "./kit.module.css";
import { State } from "./state.tsx";
import type { Status } from "./types.ts";

export type TextProps = Status & { readonly text: string };

/** Words, as Markdown. */
export function Text({ text, ...status }: TextProps) {
	return (
		<State {...status} empty={text === "" ? (status.empty ?? "Nothing is written here.") : undefined}>
			<div className={css.text} data-kit="text">
				<Markdown text={emphasis(text)} allowedTags={TAGS} />
			</div>
		</State>
	);
}
