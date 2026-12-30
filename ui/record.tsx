import type { Figure } from "./figures.tsx";
import { isRed, show } from "./format.ts";
import { Help } from "./help.tsx";
import css from "./kit.module.css";
import { State } from "./state.tsx";
import type { Status } from "./types.ts";

export type RecordData = {
	readonly id: string;
	readonly title: string;
	readonly subtitle?: string;
	readonly sections: readonly { readonly title: string; readonly fields: readonly Figure[] }[];
};
export type RecordProps = Status & {
	readonly record: RecordData | null | undefined;
	/** Leaves the title out, where what is around it says it already. */
	readonly untitled?: boolean;
};

/** One item's fields, in sections. */
export function Record({ record, untitled = false, ...status }: RecordProps) {
	return (
		<State {...status} empty={record ? undefined : (status.empty ?? "Nothing is open.")}>
			{record && (
				<article className={css.record} data-kit="record">
					{!untitled && (
						<header>
							<h2 className={css.title}>{record.title}</h2>
							<p className={css.quiet}>{record.subtitle}</p>
						</header>
					)}
					{record.sections.map(({ title, fields }) => (
						<section key={title}>
							<h3 className={css.heading}>{title}</h3>
							<dl className={css.fields}>
								{fields.map(({ id, label, value, help, ...format }) => (
									<div key={id}>
										<dt className={css.quiet}>
											<Help says={help}>{label}</Help>
										</dt>
										<dd className={isRed(value, format) ? css.negative : undefined}>
											{show(value, format)}
											{format.unit && <small className={css.quiet}> {format.unit}</small>}
										</dd>
									</div>
								))}
							</dl>
						</section>
					))}
				</article>
			)}
		</State>
	);
}
