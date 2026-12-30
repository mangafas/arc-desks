// Work on its way: cards through stages, the steps one card has to pass, and what waits for an answer.
import { Button } from "@earendil-works/elanor-react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { Fit } from "./fit.tsx";
import { show } from "./format.ts";
import css from "./kit.module.css";
import more from "./more.module.css";
import { State } from "./state.tsx";
import type { Format, Open, Status } from "./types.ts";
import { type Word, word } from "./words.ts";

export type Card = Format & {
	readonly id: string;
	readonly stage: string;
	readonly title: string;
	readonly note?: string;
	readonly value?: number;
	/** Whose it is, since when, or whatever else is small print. */
	readonly from?: string;
	/** Why it may not go on. It can still go back. */
	readonly blocked?: string;
};
export type StagesProps = Status & {
	readonly label: string;
	readonly stages: readonly string[];
	readonly cards: readonly Card[];
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
	/** Allow moves on screen. An onMove handler also enables this by default. */
	readonly movable?: boolean;
	readonly onMove?: (id: string, stage: string) => void;
};
/** Things in the stage each has reached. When movable, drag one or use the arrow keys: what is blocked won't go on. */
export function Stages(props: StagesProps) {
	const { label, stages, selected, onOpen, onMove } = props;
	const movable = props.movable ?? !!onMove;
	const host = useRef<HTMLElement>(null);
	const [moved, setMoved] = useState<{ readonly [card: string]: string }>({});
	const [held, setHeld] = useState<{ id: string; dx: number; dy: number; over: string | undefined }>();
	const [said, setSaid] = useState("");
	const dragged = useRef(false);
	const cards = props.cards.map((card) => ({ ...card, stage: moved[card.id] ?? card.stage }));
	const may = (card: Card, to: string) => !card.blocked || stages.indexOf(to) <= stages.indexOf(card.stage);
	const move = (card: Card, to: string | undefined) => {
		if (to === undefined || to === card.stage) return;
		if (!may(card, to)) return setSaid(`${card.title} can’t go on. ${card.blocked}.`);
		setMoved({ ...moved, [card.id]: to });
		setSaid(`${card.title} is now under ${to}.`);
		onMove?.(card.id, to);
	};
	const grab = (card: Card) => (event: PointerEvent<HTMLElement>) => {
		if (!movable || event.button !== 0 || event.pointerType === "touch") return;
		const [x, y] = [event.clientX, event.clientY];
		// Zoomed out, a card goes further than its own pixels say.
		const scale = event.currentTarget.currentCSSZoom ?? 1;
		dragged.current = false;
		let over: string | undefined;
		const drag = (e: globalThis.PointerEvent) => {
			const [dx, dy] = [e.clientX - x, e.clientY - y];
			if (Math.hypot(dx, dy) < 5 && !dragged.current) return;
			dragged.current = true;
			over = [...host.current!.querySelectorAll<HTMLElement>("[data-stage]")].find((lane) => {
				const box = lane.getBoundingClientRect();
				return e.clientX >= box.left && e.clientX < box.right;
			})?.dataset.stage;
			setHeld({ id: card.id, dx: dx / scale, dy: dy / scale, over });
		};
		const stop = () => {
			removeEventListener("pointermove", drag);
			removeEventListener("pointerup", drop);
			removeEventListener("pointercancel", stop);
			setHeld(undefined);
		};
		const drop = () => {
			stop();
			if (dragged.current) move(card, over);
		};
		addEventListener("pointermove", drag);
		addEventListener("pointerup", drop);
		addEventListener("pointercancel", stop);
	};
	return (
		<State {...props} empty={cards.length === 0 ? (props.empty ?? "Nothing is on its way.") : undefined}>
			<div className={css.fill} data-kit="stages">
				{movable && <output className={css.quiet}>{said || "Drag a card, or press left and right on it"}</output>}
				<Fit>
					<section ref={host} className={more.stages} aria-label={label}>
						{stages.map((stage) => {
							const here = cards.filter((card) => card.stage === stage);
							const holding = held && cards.find((card) => card.id === held.id);
							const over = held?.over === stage && holding && holding.stage !== stage;
							return (
								<section
									key={stage}
									aria-label={stage}
									data-stage={stage}
									data-over={over ? (may(holding, stage) ? "yes" : "no") : undefined}
								>
									<h3 className={css.heading}>
										{stage} <span className={css.quiet}>{here.length}</span>
									</h3>
									<ul>
										{here.map((card) => (
											<li key={card.id}>
												<button
													type="button"
													className={more.card}
													data-card={card.id}
													data-moves={movable || undefined}
													disabled={!onOpen && !movable}
													data-held={held?.id === card.id || undefined}
													aria-pressed={onOpen ? selected === card.id : undefined}
													style={
														held?.id === card.id
															? { transform: `translate(${held.dx}px, ${held.dy}px)` }
															: undefined
													}
													onPointerDown={grab(card)}
													onClick={() => {
														if (!dragged.current) onOpen?.(card.id);
														dragged.current = false;
													}}
													onKeyDown={(event) => {
														const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
														if (by === undefined || !movable) return;
														event.preventDefault();
														move(card, stages[stages.indexOf(stage) + by]);
													}}
												>
													<span className={more.pair}>
														<span className={css.heading}>{card.title}</span>
														{card.value !== undefined && (
															<span className={more.end}>
																{show(card.value, card)}{" "}
																<small className={css.quiet}>{card.unit}</small>
															</span>
														)}
													</span>
													{card.note && <span>{card.note}</span>}
													{card.blocked && <span className={css.negative}>{card.blocked}</span>}
													{card.from && <span className={css.quiet}>{card.from}</span>}
												</button>
											</li>
										))}
									</ul>
								</section>
							);
						})}
					</section>
				</Fit>
			</div>
		</State>
	);
}

export type Step = {
	readonly id: string;
	readonly label: string;
	readonly state: string;
	readonly note?: string;
	/** Who did it, when, or whatever else is small print. */
	readonly from?: string;
};
export type StepsProps = Status & {
	readonly label: string;
	readonly steps: readonly Step[];
	/** What the states are called, and how each is drawn: `hollow` is where it stands now. */
	readonly states?: readonly Word[];
};
/** What one thing has passed, where it stands, and what is left. */
export function Steps({ label, steps, states = [], ...status }: StepsProps) {
	return (
		<State {...status} empty={steps.length === 0 ? (status.empty ?? "There are no steps.") : undefined}>
			<ol className={more.steps} aria-label={label} data-kit="steps">
				{steps.map((step) => {
					const { label: said, look } = word(states, step.state);
					return (
						<li key={step.id} data-look={look} aria-current={look === "hollow" ? "step" : undefined}>
							<span className={css.heading}>{step.label}</span>
							<span className={look === "bad" ? css.negative : css.quiet}>{said}</span>
							{step.note && <span>{step.note}</span>}
							{step.from && <span className={css.quiet}>{step.from}</span>}
						</li>
					);
				})}
			</ol>
		</State>
	);
}

export type Waiting = {
	readonly id: string;
	readonly kind: string;
	readonly title: string;
	readonly note?: string;
	readonly from?: string;
	readonly urgent?: boolean;
	/** What it opens; its own `id` if left out. */
	readonly ref?: string;
};
export type QueueProps = Status & {
	readonly label: string;
	readonly items: readonly Waiting[];
	readonly answers?: readonly { readonly id: string; readonly label: string; readonly key: string }[];
	/** Where the promise it returns fails, the answer was not kept: the thing waits again. */
	readonly onAnswer?: (id: string, answer: string) => unknown;
	/** The last answer was taken back. */
	readonly onBack?: (id: string) => void;
	readonly selected?: string | undefined;
	readonly onOpen?: Open | undefined;
};
const ANSWERS = [
	{ id: "done", label: "Done", key: "e" },
	{ id: "later", label: "Later", key: "l" },
	{ id: "agent", label: "Give to an agent", key: "a" },
];
/** Things that wait for a person, one at a time. J and K move, a letter answers, U takes the last answer back. */
export function Queue({ label, items, answers = ANSWERS, onAnswer, onBack, selected, onOpen, ...status }: QueueProps) {
	const [given, setGiven] = useState<readonly { readonly id: string; readonly answer: string }[]>([]);
	const [at, setAt] = useState(0);
	const list = useRef<HTMLUListElement>(null);
	const left = items.filter((item) => !given.some((g) => g.id === item.id));
	const now = Math.min(at, Math.max(0, left.length - 1));
	const answer = (id: string, what: string) => {
		setGiven((now) => [...now, { id, answer: what }]);
		Promise.resolve(onAnswer?.(id, what)).catch(() => setGiven((now) => now.filter((one) => one.id !== id)));
	};
	const back = () => {
		const last = given.at(-1);
		setGiven(given.slice(0, -1));
		if (last) onBack?.(last.id);
	};
	useEffect(() => {
		list.current?.children[now]?.scrollIntoView({ block: "nearest" });
	}, [now]);
	const last = given.at(-1);
	return (
		<State {...status} empty={items.length === 0 ? (status.empty ?? "Nothing waits for you.") : undefined}>
			<div className={css.fill} data-kit="queue">
				<div className={more.legend}>
					<output className={css.quiet}>
						{left.length} left
						{last && `. Last: ${answers.find((a) => a.id === last.answer)?.label.toLowerCase()}`}
					</output>
					{last && (
						<Button hierarchy="tertiary" density="compact" onClick={back}>
							Undo (U)
						</Button>
					)}
				</div>
				<ul
					ref={list}
					className={more.queue}
					aria-label={label}
					// biome-ignore lint/a11y/noNoninteractiveTabindex: takes the keys
					tabIndex={0}
					onKeyDown={(event) => {
						if (event.metaKey || event.ctrlKey || event.altKey) return;
						const key = event.key.toLowerCase();
						const what = answers.find((a) => a.key === key);
						if (key === "j") setAt(Math.min(left.length - 1, now + 1));
						else if (key === "k") setAt(Math.max(0, now - 1));
						else if (key === "u") back();
						else if (what && left[now]) answer(left[now].id, what.id);
						// On a button, Enter is the button's own.
						else if (key === "enter" && event.target === list.current && left[now] && onOpen)
							onOpen(left[now].ref ?? left[now].id);
						else return;
						event.preventDefault();
					}}
				>
					{left.map((item, i) => (
						<li
							key={item.id}
							data-now={i === now || undefined}
							data-pressed={selected === (item.ref ?? item.id) || undefined}
						>
							<button
								type="button"
								className={more.ask}
								aria-pressed={onOpen ? selected === (item.ref ?? item.id) : undefined}
								// Only the keyboard moves it here: under a pointer the row would shift before the click lands.
								onFocus={(event) => event.currentTarget.matches(":focus-visible") && setAt(i)}
								onClick={() => {
									setAt(i);
									onOpen?.(item.ref ?? item.id);
								}}
							>
								<span className={more.pair}>
									<span className={css.heading}>{item.title}</span>
									<span className={item.urgent ? css.negative : css.quiet}>
										{item.urgent ? `${item.kind}, now` : item.kind}
									</span>
								</span>
								<span>{item.note}</span>
								<span className={css.quiet}>{item.from}</span>
							</button>
							{i === now && (
								<span className={more.answers}>
									{answers.map((a) => (
										<Button
											key={a.id}
											hierarchy="secondary"
											density="compact"
											onClick={() => answer(item.id, a.id)}
										>
											{a.label} ({a.key.toUpperCase()})
										</Button>
									))}
								</span>
							)}
						</li>
					))}
					{left.length === 0 && <li className={css.state}>That was all of it.</li>}
				</ul>
			</div>
		</State>
	);
}
