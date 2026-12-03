import type { EndMapSAYEventInterface } from "../event-interface/index.js";
import { SAYEvent } from "./SAYEvent.js";

/**
 * Event name constant for YAML end-map events (`"endMap"`).
 */
export const SAY_END_MAP_EVENT_TYPE = "endMap";

/**
 * Event class representing the end of a YAML map (mapping).
 */
export class EndMapEvent extends SAYEvent<typeof SAY_END_MAP_EVENT_TYPE> implements EndMapSAYEventInterface {
  constructor() {
    super(SAY_END_MAP_EVENT_TYPE);
  }
}
