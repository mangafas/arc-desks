// What Arc adds to Roam's page: a board's own view, and the world as an app.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { appView, MonitoringIcon, type ThingViewProps, thingPage } from "@earendil-works/pi-roam/v1/web";
import { WorldApp, worldRoute } from "./app.tsx";
import { Board, READ } from "./board.tsx";
import { BoardKind, BoardView, WorldAppId } from "./contract.ts";
import { receiptMentions } from "./evidence.tsx";
import { messages } from "./messages.ts";

const View = ({ held }: ThingViewProps<typeof BoardKind, typeof READ>) => <Board held={held} />;

export default defineFacet((_host, self) => {
	receiptMentions(self);
	thingPage(self, BoardKind, {
		title: messages.message("board"),
		icon: MonitoringIcon,
		views: [{ id: BoardView, title: messages.message("board"), area: "main", component: View, read: READ }],
	});
	appView(self, {
		id: WorldAppId,
		title: messages.message("world"),
		icon: MonitoringIcon,
		component: WorldApp,
		chrome: "app",
		route: worldRoute,
	});
	self.contribute(Translations, messages.translations);
});
