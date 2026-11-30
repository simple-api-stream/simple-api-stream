import type { StartMapSAJEventInterface } from "../event-interface/index.js";
import { SAJEvent } from "./SAJEvent.js";

/**
 * Event name constant for JSON map (object) start events.
 */
export const SAJ_START_MAP_EVENT_TYPE = "startMap";

/**
 * Event class representing the start of a JSON map / object (`{`).
 */
export class StartMapEvent extends SAJEvent<typeof SAJ_START_MAP_EVENT_TYPE> implements StartMapSAJEventInterface {
  constructor() {
    super(SAJ_START_MAP_EVENT_TYPE);
  }
}
