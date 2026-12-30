import css from "./marks.module.css";

/** What a small square beside a name means. Its colour is its place in the list: green, blue, purple, grey. */
export type Mark = { readonly id: string; readonly label: string };

const place = (marks: readonly Mark[], id: unknown) =>
	Math.min(
		3,
		marks.findIndex((mark) => mark.id === id),
	);
/** The class of a mark's square, for what draws its own. */
export const markClass = (marks: readonly Mark[], id: unknown): string | undefined => {
	const at = place(marks, id);
	return at < 0 ? undefined : `${css.mark} ${[css.first, css.second, css.third, css.fourth][at]}`;
};
export function Square({ marks, id }: { readonly marks: readonly Mark[]; readonly id: unknown }) {
	const name = markClass(marks, id);
	return name && <i className={name} title={marks.find((mark) => mark.id === id)!.label} />;
}
export function MarkKey({ marks }: { readonly marks: readonly Mark[] }) {
	return (
		<ul className={css.key} aria-label="Key">
			{marks.map(({ id, label }) => (
				<li key={id}>
					<Square marks={marks} id={id} /> {label}
				</li>
			))}
		</ul>
	);
}
