import { Button, Skeleton } from "@earendil-works/elanor-react";
import type { ReactNode } from "react";
import css from "./kit.module.css";
import type { Status } from "./types.ts";

type Props = Omit<Status, "empty"> & {
	/** Said in place of the content, when there is none. */
	readonly empty?: string | undefined;
	/** The content stays mounted beneath: for what is costly to draw again. */
	readonly over?: boolean;
	readonly children?: ReactNode;
};

/** A component's content, or why there is none: on its way, failed, or nothing there. */
export function State({ loading, error, onRetry, empty, over = false, children }: Props) {
	const instead = error ? (
		<div className={css.state} role="alert" data-kit-state="failed">
			<strong>This didn’t load</strong>
			<span className={css.quiet}>{error}</span>
			{onRetry && (
				<Button hierarchy="secondary" density="compact" onClick={onRetry}>
					Try again
				</Button>
			)}
		</div>
	) : loading ? (
		<div className={css.loading} aria-busy="true" data-kit-state="loading">
			{[92, 78, 85, 64].map((wide) => (
				<Skeleton key={wide} style={{ inlineSize: `${wide}%`, blockSize: "12px" }} />
			))}
		</div>
	) : empty !== undefined ? (
		<div className={css.state} data-kit-state="empty">
			<span className={css.quiet}>{empty}</span>
		</div>
	) : null;
	if (!over) return instead ?? children;
	return (
		<div className={css.over}>
			{children}
			{instead && <div className={css.cover}>{instead}</div>}
		</div>
	);
}
