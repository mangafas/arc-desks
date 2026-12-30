import { Button } from "@earendil-works/elanor-react";
import { useState } from "react";
import { fits, pageProblems, partsOf, specOf, spoken } from "../../kit/fit.ts";
import type { Page, Tile } from "../../kit/specs.ts";
import { State } from "../../ui/state.tsx";
import { Options } from "../options.tsx";
import { drawing, type Handed } from "../tile.ts";
import css from "./inspect.module.css";
import spec from "./spec.ts";

export default drawing(spec, ({ value, inner, options }) =>
	options.inspect ? <Inspect key={JSON.stringify(value)} page={value as Page} inner={inner} /> : inner(value as Page),
);

function Inspect({ page, inner }: { page: Page; inner: Handed["inner"] }) {
	const [current, setCurrent] = useState(page);
	const [at, select] = useState(0);
	const [draft, edit] = useState<string>();
	const [field, setField] = useState<"options" | "data">("options");
	const [error, fail] = useState<string>();
	const choices = partsOf(current).flatMap(({ tab, tiles }) =>
		tiles.map((tile) => ({ tile, title: [tab?.title, tile?.title].filter(Boolean).join(" / ") })),
	);
	const tile = choices[at]?.tile;
	if (!tile) return inner(current, true);
	const { ask, sets, opens, opensPage, about } = tile;
	const text = draft ?? JSON.stringify(tile[field] ?? {}, null, 2);
	function change(reset: boolean) {
		try {
			const original = partsOf(page).flatMap((p) => p.tiles)[at]!;
			const value = reset ? original[field] : JSON.parse(text);
			const updated = { ...tile, [field]: value };
			if (reset && !Object.hasOwn(original, field)) delete updated[field];
			if (field === "data" && !Array.isArray(value)) return fail("Data must be a list of rows.");
			const replace = (t: Tile) => (t === tile ? updated : t);
			const next: Page = {
				...current,
				...(current.tiles && { tiles: current.tiles.map(replace) }),
				...(current.tabs && { tabs: current.tabs.map((tab) => ({ ...tab, tiles: tab.tiles.map(replace) })) }),
			};
			const wrong = pageProblems(next);
			if (wrong.length) return fail(wrong.map((p) => p.problem).join(" · "));
			if (!updated.ask) {
				const problems = fits(updated, updated.data);
				if (problems.length) return fail(problems.join(" · "));
			}
			setCurrent(next);
			edit(undefined);
			fail(undefined);
		} catch (e) {
			fail(String(e));
		}
	}
	return (
		<div className={css.inspect}>
			<details>
				<summary>Configuration</summary>
				<div className={css.controls}>
					<select
						aria-label="Tile"
						value={at}
						onChange={(e) => {
							select(Number(e.target.value));
							setField("options");
							edit(undefined);
							fail(undefined);
						}}
					>
						{choices.map(({ tile, title }, index) => (
							<option key={`${index}:${title}`} value={index}>
								{title} · {tile?.component}
							</option>
						))}
					</select>
					{Array.isArray(tile.data) && (
						<select
							aria-label="Edit"
							value={field}
							onChange={(e) => {
								setField(e.target.value === "options" ? "options" : "data");
								edit(undefined);
								fail(undefined);
							}}
						>
							<option value="options">Options</option>
							<option value="data">Data</option>
						</select>
					)}
					<Button onClick={() => change(false)}>Preview</Button>
					<Button hierarchy="tertiary" onClick={() => change(true)}>
						Reset
					</Button>
				</div>
				{field === "options" && <Options tile={tile} text={text} edit={edit} />}
				<textarea
					aria-label={`Tile ${field}`}
					spellCheck={false}
					rows={8}
					value={text}
					onChange={(e) => edit(e.target.value)}
				/>
				{error && <State error={error} />}
				{(ask || sets || opens || opensPage || about) && (
					<details>
						<summary>Source and interactions</summary>
						<pre>{JSON.stringify({ ask, sets, opens, opensPage, about }, null, 2)}</pre>
					</details>
				)}
				<details>
					<summary>{spoken(field)} schema</summary>
					<pre>{JSON.stringify(specOf(tile)?.[field], null, 2)}</pre>
				</details>
				<details>
					<summary>Page JSON</summary>
					<pre>{JSON.stringify(current, null, 2)}</pre>
				</details>
			</details>
			{inner(current, true)}
		</div>
	);
}
