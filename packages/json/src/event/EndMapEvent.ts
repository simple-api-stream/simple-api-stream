import type { EndMapSAJEventInterface } from "../event-interface/index.js";
import { SAJEvent } from "./SAJEvent.js";

/**
 * Event name constant for JSON map (object) end events.
 */
export const SAJ_END_MAP_EVENT_TYPE = "endMap";

/**
 * Event class representing the end of a JSON map / object (`}`).
 */
export class EndMapEvent extends SAJEvent<typeof SAJ_END_MAP_EVENT_TYPE> implements EndMapSAJEventInterface {
  constructor() {
    super(SAJ_END_MAP_EVENT_TYPE);
  }
}
