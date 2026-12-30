// What every component takes: data that could be JSON, and callbacks. Nothing here knows a product or a measure.
export type Json = string | number | boolean | null | readonly Json[] | { readonly [key: string]: Json | undefined };
export type Row = { readonly [column: string]: Json | undefined };

/** How a value reads. A number may have a unit (said once, in the header), digits, and a plus sign when `signed`. */
export type Format = {
	readonly kind?: "text" | "number" | "date" | "time" | "tag";
	readonly unit?: string;
	readonly digits?: number;
	readonly signed?: boolean;
	/** false: below zero is not red. */
	readonly red?: boolean;
};

/** Where a component's data is. With none of these set, the data is there. */
export type Status = {
	readonly loading?: boolean;
	readonly error?: string | undefined;
	readonly onRetry?: (() => void) | undefined;
	/** What to say when there is nothing to show. */
	readonly empty?: string;
};

export type Open = (id: string) => void;
