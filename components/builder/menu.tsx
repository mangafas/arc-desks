import { useId, useRef } from "react";
import { Icon, type IconName } from "../../ui/icon.tsx";
import css from "./builder.module.css";

type Item = { readonly icon: IconName; readonly label: string; readonly act: () => void };
/** What is needed now and then, behind one button. The browser closes it on a press elsewhere, and on Escape. */
export function Menu({ items }: { readonly items: readonly (Item | false | undefined)[] }) {
	const id = useId();
	const list = useRef<HTMLDivElement>(null);
	return (
		<>
			<button type="button" className={css.more} popoverTarget={id} aria-label="More" title="More">
				<Icon name="more" />
			</button>
			<div ref={list} id={id} popover="auto" className={css.menu}>
				{items.map(
					(item) =>
						item && (
							<button
								key={item.label}
								type="button"
								onClick={() => {
									list.current?.hidePopover();
									item.act();
								}}
							>
								<Icon name={item.icon} />
								{item.label}
							</button>
						),
				)}
			</div>
		</>
	);
}
