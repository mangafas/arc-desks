// Bold and italics are lost in Roam 1.11.0: Elanor's Markdown takes marked-cjk-friendly's "not mine" for "not emphasis",
// and prints the asterisks. Until that is fixed there, both go in as tags. Code and escaped marks stay as they are.
export const TAGS = { strong: [], em: [] } as const;

const CODE = /(```[\s\S]*?```|`[^`\n]*`)/;
/** Between two marks: not empty, on one line, and without a space inside of either. */
const WORDS = "(?=\\S)([^\\n]*?\\S)";
const BOLD = new RegExp(`(?<![\\\\*])\\*\\*${WORDS}\\*\\*(?!\\*(?!\\*))`, "g");
// Not inside a word or a sum, so that 2*3*4 and a_b_c are left alone.
const STAR = new RegExp(`(?<![\\\\*\\p{L}\\p{N}])\\*${WORDS}\\*(?![*\\p{L}\\p{N}])`, "gu");
const LINE = new RegExp(`(?<![\\\\_\\p{L}\\p{N}])_${WORDS}_(?![_\\p{L}\\p{N}])`, "gu");

export const emphasis = (text: string): string =>
	text
		.split(CODE)
		.map((part, i) =>
			i % 2 === 1
				? part
				: part.replace(BOLD, "<strong>$1</strong>").replace(STAR, "<em>$1</em>").replace(LINE, "<em>$1</em>"),
		)
		.join("");
