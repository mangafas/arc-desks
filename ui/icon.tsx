import ICONS from "../kit/icons.json" with { type: "json" };

export type IconName = keyof typeof ICONS;
/** A line icon by its name in `kit/icons.json`. A name that isn't there is a page. */
export function Icon({ name }: { readonly name: string }) {
	return (
		<svg
			viewBox="0 0 24 24"
			width="18"
			height="18"
			fill="none"
			stroke="currentColor"
			strokeWidth={name === "more" ? 2.8 : 1.7}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<path d={ICONS[name as IconName] ?? ICONS.page} />
		</svg>
	);
}
