import { Fit } from "../../ui/fit.tsx";
import { show } from "../../ui/format.ts";
import { State } from "../../ui/state.tsx";
import { drawing } from "../tile.ts";
import css from "./formula.module.css";
import spec, { type Formula, type Term } from "./spec.ts";

/** A percent is no number without its sign. What the rest is counted in stands with the result. */
const said = ({ value = null, unit, digits }: Pick<Term, "value" | "unit" | "digits">) =>
	`${show(value, { kind: "number", unit, digits })}${unit === "%" && value !== null ? "%" : ""}`;

/** The formula in letters, and under each letter today's number. */
export default drawing(spec, ({ value, said: { label } }) => {
	const formula = value as Formula | null;
	if (!formula) return <State empty="Not known with these settings.">{null}</State>;
	const { result, of, terms, test, assumes = [] } = formula;
	const parts = terms.filter((term) => term.means);
	return (
		<section className={css.formula} aria-label={label}>
			<Fit>
				<table className={css.line}>
					<tbody>
						<tr className={css.letters}>
							<th scope="row">{result.label}</th>
							{terms.map((term) => (
								<Pair key={term.id} op={term.op} text={term.symbol} />
							))}
						</tr>
						<tr className={css.numbers}>
							<td>
								{said(result)}
								{result.unit && result.unit !== "%" && <span className={css.unit}> {result.unit}</span>}
							</td>
							{terms.map((term) => (
								<Pair key={term.id} op={term.op} text={term.symbol ? said(term) : ""} />
							))}
						</tr>
					</tbody>
				</table>
			</Fit>
			<dl className={css.parts}>
				{of && (
					<div>
						<dt>For</dt>
						<dd>{of}</dd>
					</div>
				)}
				{parts.map((term) => (
					<div key={term.id}>
						<dt>{term.symbol}</dt>
						<dd>{term.means}</dd>
					</div>
				))}
				{test && (
					<div>
						<dt>Tested</dt>
						<dd>{test}</dd>
					</div>
				)}
				{assumes.length > 0 && (
					<div>
						<dt>Assumes</dt>
						<dd>
							{assumes.map((line) => (
								<p key={line}>{line}</p>
							))}
						</dd>
					</div>
				)}
			</dl>
		</section>
	);
});

const Pair = ({ op, text }: { readonly op: string; readonly text: string }) => (
	<>
		<td className={css.op}>{op}</td>
		<td>{text}</td>
	</>
);
