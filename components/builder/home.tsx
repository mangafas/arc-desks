import { type ReactNode, useState } from "react";
import type { Room } from "../../contract.ts";
import { City } from "../../kit/designs/template.credit/cover.tsx";
import { Lines } from "../../kit/designs/template.data/cover.tsx";
import { Garden } from "../../kit/designs/template.garden/cover.tsx";
import { Icon } from "../../ui/icon.tsx";
import css from "./home.module.css";
import { label, type Release } from "./library.tsx";

function Paper() {
	return (
		<svg
			viewBox="0 0 360 148"
			aria-hidden="true"
			fill="none"
			stroke="#766451"
			strokeWidth="1.25"
			strokeLinejoin="round"
		>
			<path fill="#cdb898" stroke="none" d="M101 98l96 47 90-46-95-47z" />
			{[0, 1, 2].map((i) => (
				<g key={i} transform={`translate(0 ${-15 * i})`}>
					<path d="M91 91v4l89 44 89-44v-4" fill="#e0c8a7" />
					<path d="M91 91l89-44 89 44-89 44z" fill={i === 2 ? "#fffcf5" : "#f7eddc"} />
					<path d="M180 135v4" />
				</g>
			))}
			<path d="M111 61l69-34 69 34-69 34z" strokeDasharray="3 3" stroke="#bea88b" />
			<path d="M165 54l30 14m0-14-30 14" strokeWidth="3" strokeLinecap="round" />
		</svg>
	);
}

const covers: Record<string, () => ReactNode> = {
	"kit.template.credit": City,
	"kit.template.garden": Garden,
	"kit.template.data": Lines,
};
type Entry = Omit<Room, "room"> & { room?: Room["room"] };
type Props = {
	desks: Entry[];
	designs: Readonly<Record<string, string>>;
	open: (id: string, room?: Room["room"]) => void;
	navigate: ((path: string) => void) | undefined;
	refresh: () => void;
	/** None in a desk with areas: its frame has the bar and the agent. */
	agent: (() => void) | undefined;
	asking: boolean;
	create: () => void;
	name: string;
	rename: (name: string) => void;
	template: string;
	choose: (id: string) => void;
	privateDesk: boolean;
	restrict: (flag: boolean) => void;
	model: ReactNode;
	releases: Release[];
	shared: Release | undefined;
};
export function DeskHome({
	desks,
	designs,
	navigate,
	open,
	refresh,
	agent,
	asking,
	create,
	name,
	rename,
	template,
	choose,
	privateDesk,
	restrict,
	model,
	releases,
	shared,
}: Props) {
	const [query, search] = useState("");
	const visible = desks
		.filter((d) => d.name.toLowerCase().includes(query.trim().toLowerCase()))
		.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
	const templates = Object.entries(designs).filter(([id]) => id.startsWith("kit.template."));
	return (
		<div className={css.home}>
			{agent && (
				<header className={css.bar}>
					<div className={css.brand}>
						<svg
							width="34"
							height="30"
							viewBox="0 0 34 30"
							fill="none"
							stroke="currentColor"
							strokeWidth="3.4"
							aria-hidden="true"
						>
							<path d="M2 27V17a15 15 0 1 1 30 0v10M8 27V17a9 9 0 1 1 18 0v10M14 27V17a3 3 0 1 1 6 0v10" />
						</svg>
						Arc
					</div>
					{navigate && (
						<nav aria-label="Arc">
							<button type="button" onClick={() => navigate("home")}>
								<Icon name="board" />
								Board
							</button>
							<button type="button" onClick={() => navigate("kit/world")}>
								<Icon name="arcs" />
								Arcs
							</button>
							<button type="button" onClick={() => navigate("kit.scripts/example")}>
								<Icon name="formula" />
								Scripts
							</button>
							<button type="button" onClick={() => navigate("kit/catalogue")}>
								<Icon name="kit" />
								The kit
							</button>
						</nav>
					)}
					<button type="button" className={css.agent} aria-pressed={asking} onClick={agent}>
						{asking ? "Close agent" : "Open agent"}
					</button>
				</header>
			)}
			<div className={css.body}>
				<div className={css.heading}>
					<h1>Create a desk</h1>
					{releases.length > 0 && (
						<div className={css.control}>
							<Icon name="kit" />
							<select
								aria-label="Shared design"
								value={shared?.item ?? ""}
								onChange={(e) => choose(e.target.value)}
							>
								<option value="">World library</option>
								{releases.map((r) => (
									<option key={r.item} value={r.item}>
										{label(r)}
									</option>
								))}
							</select>
							<Icon name="down" />
						</div>
					)}
				</div>
				<fieldset className={css.choices} aria-label="Starting design">
					{[["", "Blank desk"] as const, ...templates].map(([id, title]) => {
						const Cover = covers[id] ?? Paper;
						return (
							<button type="button" key={id} aria-pressed={template === id} onClick={() => choose(id)}>
								<span className={css.cover}>
									<Cover />
								</span>
								<span className={css.caption}>
									{title}
									<span>{template === id && <Icon name="tick" />}</span>
								</span>
							</button>
						);
					})}
				</fieldset>
				{template && (
					<output>
						{shared
							? `Uses live bindings from ${shared.by} · v${shared.version}`
							: "This template uses invented data."}
					</output>
				)}
				<form
					className={css.form}
					onSubmit={(e) => {
						e.preventDefault();
						if (name.trim()) create();
					}}
				>
					<label>
						Desk name
						<input
							aria-label="Desk name"
							placeholder="Name your desk"
							value={name}
							maxLength={120}
							onChange={(e) => rename(e.target.value)}
						/>
					</label>
					<label>
						Access
						<span className={css.control}>
							<Icon name={privateDesk ? "lock" : "globe"} />
							<select
								aria-label="Desk access"
								value={privateDesk ? "private" : "world"}
								onChange={(e) => restrict(e.target.value === "private")}
							>
								<option value="world">Everyone in this world</option>
								<option value="private">Private · invite people</option>
							</select>
							<Icon name="down" />
						</span>
					</label>
					{model && <div className={css.model}>Agent model {model}</div>}
					<button className={css.create} type="submit" disabled={!name.trim()}>
						Create desk <Icon name="arrow" />
					</button>
				</form>
				<section className={css.saved}>
					<div className={css.heading}>
						<h2>Your desks</h2>
						{desks.length > 0 && (
							<div className={css.control}>
								<Icon name="search" />
								<input
									type="search"
									aria-label="Search desks"
									placeholder="Search desks"
									value={query}
									onChange={(e) => search(e.target.value)}
								/>
							</div>
						)}
						<button
							className={css.refresh}
							type="button"
							onClick={refresh}
							aria-label="Refresh desks"
							title="Refresh desks"
						>
							<Icon name="refresh" />
						</button>
					</div>
					{visible.map((d) => (
						<button key={d.room ?? d.id} type="button" className={css.desk} onClick={() => open(d.id, d.room)}>
							<span className={css.emblem}>
								<Icon name="desk" />
							</span>
							<strong>{d.name}</strong>
							<span>
								<Icon name={d.room ? "lock" : "globe"} />
								{d.room ? "Members" : "World"}
							</span>
							<span>Revision {d.revision}</span>
							<time dateTime={d.at}>
								{new Date(d.at).toLocaleDateString(undefined, {
									month: "short",
									day: "numeric",
									year: "numeric",
								})}
							</time>
							<Icon name="arrow" />
						</button>
					))}
					{!visible.length && (
						<div className={css.empty}>
							<Icon name={desks.length ? "search" : "folder"} />
							{desks.length ? (
								<>
									<span>No matching desks</span>
									<button type="button" onClick={() => search("")}>
										Clear search
									</button>
								</>
							) : (
								"No saved desks yet"
							)}
						</div>
					)}
				</section>
			</div>
		</div>
	);
}
