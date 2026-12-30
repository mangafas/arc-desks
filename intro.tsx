// The film in front of a desk. It is there the first time someone opens the desk by its own address, and after that only
// when they ask for it. An address of a page always opens that page.
import { useEffect, useRef, useState } from "react";
import css from "./areas.module.css";
import { arcPlugin } from "./plugin.ts";

const SEEN = "arc.desk.intro";
/** Whether this reader has been in. Where nothing can be kept they have, or they would see it every day. */
export function entered(): boolean {
	try {
		localStorage.setItem(`${SEEN}.can`, "1");
		return localStorage.getItem(SEEN) !== null;
	} catch {
		return true;
	}
}

/** The film says `enter` to the window around it when it is over. Its music fades while the desk appears. */
export function Intro({ onEnter, onGone }: { readonly onEnter: () => void; readonly onGone: () => void }) {
	const box = useRef<HTMLDialogElement>(null);
	const film = useRef<HTMLIFrameElement>(null);
	const [leaving, leave] = useState(false);
	const enter = () => {
		if (leaving) return;
		leave(true);
		try {
			localStorage.setItem(SEEN, "1");
		} catch {}
		onEnter();
	};
	useEffect(() => box.current?.showModal(), []);
	useEffect(() => {
		const heard = ({ source, data }: MessageEvent) =>
			source !== null && source === film.current?.contentWindow && data === "enter" && enter();
		window.addEventListener("message", heard);
		return () => window.removeEventListener("message", heard);
	});
	// biome-ignore lint/correctness/useExhaustiveDependencies: once, when it is left
	useEffect(() => {
		if (!leaving) return;
		// The desk can be used from here on. The film stays only until its sound is gone.
		box.current?.close();
		const timer = setTimeout(onGone, 1600);
		return () => clearTimeout(timer);
	}, [leaving]);
	return (
		<dialog
			ref={box}
			className={css.intro}
			aria-label="intro"
			data-arc-intro
			data-leaving={leaving || undefined}
			onCancel={(event) => {
				event.preventDefault();
				enter();
			}}
		>
			<button type="button" onClick={enter}>
				skip
			</button>
			<iframe
				ref={film}
				title="intro"
				src={arcPlugin.route("intro")}
				sandbox="allow-scripts"
				allow="autoplay"
				onLoad={() => film.current?.focus()}
			/>
		</dialog>
	);
}
