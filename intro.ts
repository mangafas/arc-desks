// The film in front of a desk, as the server hands it out: the file `intro` names in sidebar.json, in a sandbox of its own.
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { HttpResponse } from "@earendil-works/pi-roam/v1/server";
import { arcPlugin } from "./plugin.ts";

export const INTRO_ROUTE = arcPlugin.route("intro");

const RULES = [
	"default-src 'none'",
	"script-src 'unsafe-inline'",
	"style-src 'unsafe-inline'",
	"font-src data:",
	"media-src data: blob:",
	"img-src data: blob:",
	"base-uri 'none'",
	"form-action 'none'",
	"sandbox allow-scripts",
].join("; ");
/** Escape goes in, also when the film has the keyboard. */
const ESCAPE = `<script>addEventListener("keydown", (event) => { if (event.key === "Escape") parent.postMessage("enter", "*"); });</script>`;

/** Read when it is asked for, so that another file shows without a restart. */
export function introPage(framer: string | undefined, place: string | undefined): HttpResponse {
	try {
		if (!place) return { kind: "error", status: 404 };
		const { intro } = JSON.parse(readFileSync(join(place, "sidebar.json"), "utf8")) as { intro?: unknown };
		if (typeof intro !== "string" || !intro.endsWith(".html") || intro !== basename(intro))
			return { kind: "error", status: 404 };
		return {
			kind: "html",
			body: readFileSync(join(place, intro), "utf8") + ESCAPE,
			headers: {
				"Content-Security-Policy": `${RULES}; frame-ancestors 'self'${framer ? ` ${framer}` : ""}`,
				...(!framer && { "X-Frame-Options": "SAMEORIGIN" }),
			},
		};
	} catch {
		return { kind: "error", status: 404 };
	}
}
