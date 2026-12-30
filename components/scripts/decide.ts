/**
 * How the review screen says what a person decided. A page's tile is asked as whoever opens the page, and an agent may have
 * written that page. It can say an arc, a key, args and a source, but never `call`: so what comes without it is refused.
 */
export const DECIDE = { arc: "kit", key: "decideScript", call: "reviewed" } as const;
