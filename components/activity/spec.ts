import { arr, num, obj, str } from "@earendil-works/pi-schema";
import type { ActivityProps } from "../../ui/calendar.tsx";
import { component, format, type Given } from "../spec.ts";

export default component<Omit<ActivityProps, Given | "days">, ActivityProps["days"]>()({
	data: arr(obj({ date: str({ description: "2026-10-14" }), value: num({ minimum: 0 }) }, { open: true }), {
		description: "One object per day. Zero is a day with nothing. A day left out is not known, and stays blank",
	}),
	options: obj({ value: obj(format) }),

	still: () => "activity",
	named: () => ({ columns: [], moments: [{ id: "date", kind: "date" }] }),
	once: () => ({ what: "day", of: (row) => String(row.date).slice(0, 10) }),
});
