const plants = [
	{ id: "alder", name: "Alder", bed: "North", height: 420, task: "Check the stakes" },
	{ id: "fern", name: "Fern", bed: "Glasshouse", height: 46, task: "Top up the water" },
	{ id: "clover", name: "Clover", bed: "South", height: 18 },
	{ id: "dill", name: "Dill", bed: "Pots", height: 52, task: "Collect seeds" },
];
const queue = plants.flatMap((p) =>
	p.task ? [{ id: `job-${p.id}`, ref: p.id, kind: p.bed, title: p.task, note: p.name }] : [],
);
const claims = [
	{ id: "shade", title: "The fern has recovered", state: "supported" },
	{ id: "seeds", title: "The dill seed is ready", state: "open" },
];
export function illustrate(view: string, { id }: { id?: string }) {
	const plant = plants.find((p) => p.id === id) ?? plants[0]!;
	switch (view) {
		case "plants":
			return plants;
		case "queue":
			return queue;
		case "summary":
			return [
				{ id: "plants", label: "Plants", value: plants.length },
				{ id: "tasks", label: "Tasks", value: queue.length },
			];
		case "plant":
			return [
				{ id: "bed", section: plant.name, label: "Bed", value: plant.bed },
				{ id: "height", section: plant.name, label: "Height", value: plant.height, unit: "cm", kind: "number" },
				{ id: "task", section: plant.name, label: "Next job", value: plant.task ?? "None due" },
			];
		case "claims":
			return claims;
		case "sources": {
			const line = id === "seeds" ? 2 : 1;
			return {
				documents: [
					{
						id: "log",
						title: "Morning rounds",
						lines: [
							"New fronds on the fern, no yellow tips.",
							"The dill is turning brown. Check the seed heads after lunch.",
						],
					},
				],
				marks: [{ doc: "log", from: line, to: line }],
			};
		}
		default:
			throw new Error("Unknown garden view");
	}
}
