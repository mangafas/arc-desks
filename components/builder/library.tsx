import { useState } from "react";
import { partsOf } from "../../kit/fit.ts";
import type { Page } from "../../kit/specs.ts";
import css from "./builder.module.css";

export type Release = {
	item: string;
	version: number;
	by: string;
	kind: "template" | "pattern" | "tile";
	owned: boolean;
};
export type Catalogue = { items: Release[]; dependencies: { item: string; version: number; latest: number | null }[] };
export const label = (r: Release) => `${r.item} · ${r.kind} · v${r.version} · ${r.by}`;
export const reference = ({ item, version }: Release) => ({ item, version });

type Props = {
	catalogue: Catalogue;
	pages: Page[];
	revision: number;
	at: number;
	publish: ((args: Record<string, unknown>) => Promise<void>) | undefined;
	compose: ((item: string, version: number, upgrade: boolean) => void) | undefined;
};

export function LibraryPanel({ catalogue, pages, revision, at, publish, compose }: Props) {
	const { items, dependencies } = catalogue;
	const [item, choose] = useState("");
	const release = items.find((r) => r.item === item) ?? items[0];
	return (
		<div className={css.editor}>
			<section>
				<h2>World library</h2>
				{release ? (
					<>
						<select aria-label="Library item" value={release.item} onChange={(e) => choose(e.target.value)}>
							{items.map((r) => (
								<option key={r.item} value={r.item}>
									{label(r)}
								</option>
							))}
						</select>
						{compose && (
							<div className={css.row}>
								<button type="button" onClick={() => compose(release.item, release.version, false)}>
									Import {release.kind}
								</button>
								<small>Review in the editor before saving.</small>
							</div>
						)}
					</>
				) : (
					<p>No designs published yet.</p>
				)}
				{dependencies.length > 0 && (
					<>
						<h3>Dependencies</h3>
						{dependencies.map(({ item, version, latest }) => (
							<div className={css.row} key={`${item}:${version}`}>
								<strong>
									{item} · v{version}
								</strong>
								<small>{!latest ? "Withdrawn" : version === latest ? "Current" : `v${latest} available`}</small>
								{compose && latest && latest > version && (
									<button type="button" onClick={() => compose(item, latest, true)}>
										Upgrade to v{latest}
									</button>
								)}
							</div>
						))}
						<p>Upgrades replace unchanged pages and update live bindings on edited pages.</p>
					</>
				)}
			</section>
			{publish && <Publish key={at} {...{ pages, at, revision, publish }} owned={items.filter((r) => r.owned)} />}
		</div>
	);
}

function Publish({
	pages,
	at,
	revision,
	publish,
	owned,
}: Pick<Props, "pages" | "at" | "revision"> & { publish: NonNullable<Props["publish"]>; owned: Release[] }) {
	const [item, name] = useState("");
	const [part, select] = useState("page");
	const [inline, include] = useState(false);
	const [withdraw, confirm] = useState("");
	const current = pages[at];
	const tiles = current ? partsOf(current).flatMap((p) => p.tiles) : [];
	const existing = owned.find((r) => r.item === item);
	const selection = part === "all" ? {} : { page: at, ...(part !== "page" && { tile: Number(part) }) };
	const content = part === "all" ? pages : part === "page" ? current : tiles[Number(part)];
	const embedded = (part === "all" ? pages : current && part === "page" ? [current] : []).some((p) =>
		partsOf(p).some((s) => s.tiles.some((t) => t.data !== undefined)),
	);
	return (
		<section>
			<h2>Publish from this desk</h2>
			{owned.map((r) => (
				<div key={r.item} className={css.row}>
					<button type="button" onClick={() => name(r.item)}>
						{r.item} · v{r.version}
					</button>
					{withdraw === r.item ? (
						<>
							<button type="button" onClick={() => publish({ item: r.item, base: r.version, withdraw: true })}>
								Withdraw all versions
							</button>
							<button type="button" onClick={() => confirm("")}>
								Cancel
							</button>
							<small>Stops future imports and live asks. Copies and receipts remain.</small>
						</>
					) : (
						<button type="button" onClick={() => confirm(r.item)}>
							Withdraw
						</button>
					)}
				</div>
			))}
			{current && (
				<>
					<label>
						Share with everyone in this world
						<select
							aria-label="Publish selection"
							value={part}
							onChange={(e) => {
								select(e.target.value);
								include(false);
							}}
						>
							<option value="page">Pattern · {current.title}</option>
							<option value="all">Template · All pages</option>
							{tiles.map(
								(tile, i) =>
									tile.ask && (
										<option key={`${i}-${tile.title}`} value={i}>
											Tile · {tile.title}
										</option>
									),
							)}
						</select>
					</label>
					<label>
						Library name
						<input
							aria-label="Library name"
							value={item}
							maxLength={64}
							placeholder="weekly-distance"
							onChange={(e) => name(e.target.value)}
						/>
					</label>
					<details>
						<summary>Review source · Revision {revision}</summary>
						<pre className={css.definition}>{JSON.stringify(content, null, 2)}</pre>
					</details>
					<p>
						Everyone can copy this design and run its data bindings. Review labels, notes, options and arguments
						for private information.
					</p>
					{embedded && (
						<div className={css.row}>
							<label>
								<span>
									<input type="checkbox" checked={inline} onChange={(e) => include(e.target.checked)} />{" "}
									Include inline data in this release
								</span>
							</label>
						</div>
					)}
					<button
						type="button"
						disabled={!item || (embedded && !inline) || existing?.version === revision}
						onClick={() => publish({ item, revision, base: existing?.version ?? 0, ...selection, inline })}
					>
						{existing?.version === revision ? "Already published" : `Publish v${revision} to world`}
					</button>
				</>
			)}
		</section>
	);
}
