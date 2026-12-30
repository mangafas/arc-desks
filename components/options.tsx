import { specOf, spoken } from "../kit/fit.ts";
import type { Tile } from "../kit/specs.ts";
import css from "./part/inspect.module.css";
/** Small choices and the JSON editor both change the same draft. */
export function Options({ tile, text, edit }: { tile: Tile; text: string; edit: (s: string) => void }) {
	const schema = specOf(tile)?.options;
	const fields = schema?.properties as
		| Record<string, { type?: string; enum?: string[]; description?: string }>
		| undefined;
	let draft: Record<string, unknown>;
	try {
		draft = JSON.parse(text);
	} catch {
		return null;
	}
	if (!draft || typeof draft !== "object" || Array.isArray(draft)) return null;
	const controls = Object.entries(fields ?? {}).map(([name, field]) => {
		const choices = field.type === "boolean" ? [true, false] : field.enum;
		if (!choices) return null;
		const required = Array.isArray(schema.required) && schema.required.includes(name);
		return (
			<label key={name} title={field.description}>
				{spoken(name)}
				<select
					value={String(draft[name] ?? "")}
					onChange={(e) => {
						const value = choices.find((v) => String(v) === e.target.value);
						edit(JSON.stringify({ ...draft, [name]: value }, null, 2));
					}}
				>
					{!required && <option value="">Default</option>}
					{choices.map((v) => (
						<option key={String(v)} value={String(v)}>
							{spoken(String(v))}
						</option>
					))}
				</select>
			</label>
		);
	});
	return controls.some(Boolean) ? <div className={css.choices}>{controls}</div> : null;
}
