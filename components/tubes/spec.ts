import { arr, num, obj, opt, str, unsafe } from "@earendil-works/pi-schema";
import type { TubesProps } from "../../ui/tubes.tsx";
import { component, type Given, isMoment, loop } from "../spec.ts";

const nullable = <T>(type: string, description: string) => opt(unsafe<T | null>({ type: [type, "null"], description }));

type Whole = {
	sources: { id: string; label: string }[];
	stops: { id: string; label: string }[];
	links: { from: string; to: string }[];
	arrivals?: { date: string; stop: string; rows: number; source?: string | null }[];
};
export default component<Omit<TubesProps, Given | "sources" | "stops" | "arrivals">>()({
	data: obj({
		sources: arr(obj({ id: str(), label: str({ minLength: 1 }) }, { open: true }), {
			description: "Where data comes from. The first four have a colour each, the rest are grey",
		}),
		stops: arr(
			obj(
				{
					id: str(),
					label: str({ minLength: 1 }),
					rows: nullable<number>("number", "How many rows of it there are"),
					trouble: nullable<string>(
						"string",
						"What is wrong, in a word or two: Late 2 days. null when nothing is",
					),
				},
				{ open: true },
			),
			{ description: "The types of data" },
		),
		links: arr(obj({ from: str(), to: str() }, { open: true }), {
			description: "`to` is made from `from`. `from` is a source or a stop, `to` a stop",
		}),
		arrivals: opt(
			arr(
				obj(
					{
						date: str(),
						stop: str(),
						rows: num({ minimum: 0 }),
						source: nullable<string>("string", "Where it came from. null for what is worked out here"),
					},
					{ open: true },
				),
				{ description: "How many rows came in on which day, for the strip under the map" },
			),
		),
	}),
	options: obj({}),

	whole: true,
	pressed: ({ stops }) => stops,
	untrue(_, __, { value }) {
		const { sources, stops, links, arrivals = [] } = value as Whole;
		const [from, to] = [new Set(sources.map((s) => s.id)), new Set(stops.map((s) => s.id))];
		const twice = [...from].find((id) => to.has(id));
		if (twice !== undefined) return `"${twice}" is both a source and a stop. Give each an id of its own`;
		if (from.size < sources.length) return "sources: two have the same id";
		const lost = links.find((l) => !to.has(l.to) || !(from.has(l.from) || to.has(l.from)));
		if (lost) return `links: ${lost.from} to ${lost.to} names something that isn’t there, or goes to a source`;
		const bare = stops.find((stop) => !links.some((l) => l.to === stop.id));
		if (bare) return `stops: nothing leads to "${bare.id}". Say in links what it is made from`;
		const round = loop(links, [...to]);
		if (round !== undefined) return `links: "${round}" is made from itself`;
		const odd = arrivals.find((a) => !isMoment("date", a.date) || a.date.length !== 10);
		if (odd) return `arrivals: "${odd.date}" is no day, which is written 2026-10-14`;
		const stray = arrivals.find((a) => !to.has(a.stop) || (a.source != null && !from.has(a.source)));
		return stray ? `arrivals: ${stray.source ?? ""} ${stray.stop} is no source and stop of the map` : undefined;
	},
});
