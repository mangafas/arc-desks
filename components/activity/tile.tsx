import { Activity, type ActivityProps } from "../../ui/calendar.tsx";
import { drawing } from "../tile.ts";
import spec from "./spec.ts";

export default drawing(spec, ({ options, tile, list }) => (
	<Activity {...options} label={tile.title} days={list<ActivityProps["days"][number]>()} />
));
