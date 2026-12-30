/** How a state is drawn, whatever it is called: filled, only outlined, in red, or as good as absent. */
export type Look = "plain" | "hollow" | "bad" | "none";
/** A word the data uses for a state, what a reader sees for it, and how it is drawn. */
export type Word = { readonly id: string; readonly label?: string; readonly look: Look };

/** What a state is called and how it looks. One that nobody described is plain, under its own name. */
export function word(words: readonly Word[], id: string): { readonly label: string; readonly look: Look } {
	const found = words.find((one) => one.id === id);
	return { label: found?.label ?? id, look: found?.look ?? "plain" };
}
