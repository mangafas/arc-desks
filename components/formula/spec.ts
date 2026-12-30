import { arr, int, obj, opt, str, unsafe } from "@earendil-works/pi-schema";
import { component } from "../spec.ts";

const number = opt(
	unsafe<number | null>({ type: ["number", "null"], description: "null where it is not known: a dash is drawn" }),
);
const shown = { unit: opt(str()), digits: opt(int({ minimum: 0 })) };

export default component()({
	data: unsafe<Formula | null>(
		obj({
			result: obj({ label: str({ minLength: 1 }), value: number, ...shown }),
			of: opt(str({ description: "What it is worked out for, such as the name of one bed" })),
			terms: arr(
				obj({
					id: str(),
					symbol: str({ description: "How the part is written. Empty for a bracket that stands alone" }),
					op: str({ description: "What stands before it: =, +, ×, = (" }),
					value: number,
					...shown,
					means: opt(str({ description: "One line on what the part is" })),
				}),
				{ minItems: 1, description: "In the order they are written. The first has the = in its op" },
			),
			test: opt(str({ description: "How it did when it was tested, in one line. Say so where it never was" })),
			assumes: opt(arr(str(), { description: "One line for each thing it takes for granted" })),
		}),
	),
	options: obj({}),
	whole: true,
	still: () => "formula",
});

type Shown = { readonly value?: number | null; readonly unit?: string; readonly digits?: number };
export type Term = Shown & {
	readonly id: string;
	readonly symbol: string;
	readonly op: string;
	readonly means?: string;
};
export type Formula = {
	readonly result: Shown & { readonly label: string };
	readonly of?: string;
	readonly terms: readonly Term[];
	readonly test?: string;
	readonly assumes?: readonly string[];
};
