// Where a reader stands, as an address: `<page>` or `<arc>/<key>`, and what the page holds after it. So a reload, a step
// back and an address sent to someone else find the page as it was left.
import type { Shown } from "./contract.ts";
import type { Start } from "./page.tsx";

export const HOME = "home";
type Said = Pick<Shown, "arc" | "key">;
export const baseOf = ({ arc, key }: Said) => (arc === HOME ? HOME : key === "page" ? arc : `${arc}/${key}`);

/** Words are written as they are; what would be read as something else, such as the text "12", as JSON. */
const write = (value: unknown) => {
	if (typeof value !== "string") return JSON.stringify(value);
	return read(value) === value ? value : JSON.stringify(value);
};
function read(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}

/** `ward=w1&ward.name=North&.tab=runs`. The names a page holds are words, so a dot is ours. */
export function addressOf(said: Said, start?: Start): string {
	const query = new URLSearchParams();
	for (const [name, value] of Object.entries(start?.held ?? {})) {
		if (value === null || value === undefined) continue;
		query.set(name, write(value));
		const called = start?.called[name];
		if (called !== undefined && called !== String(value)) query.set(`${name}.name`, called);
	}
	if (start?.tab) query.set(".tab", start.tab);
	if (start?.cards) query.set(".cards", start.cards);
	const kept = query.toString();
	return kept ? `${baseOf(said)}/${kept}` : baseOf(said);
}

export function placeOf(address: string): Said & { readonly start?: Start } {
	const parts = address.split("/");
	const kept = parts.at(-1)!.includes("=") ? new URLSearchParams(parts.pop()) : undefined;
	const [arc = HOME, key = "page"] = parts;
	if (!kept) return { arc, key };
	const names = [...kept.keys()].filter((name) => !name.includes("."));
	const tab = kept.get(".tab");
	const cards = kept.get(".cards");
	return {
		arc,
		key,
		start: {
			held: Object.fromEntries(names.map((name) => [name, read(kept.get(name)!)])),
			called: Object.fromEntries(
				names.map((name) => [name, kept.get(`${name}.name`) ?? String(read(kept.get(name)!))]),
			),
			...(tab && { tab }),
			...(cards && { cards }),
		},
	};
}
