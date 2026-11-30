import type { EndMapSACBEventInterface } from "../event-interface/index.js";
import { SACBEvent } from "./SACBEvent.js";

/**
 * Event name constant for CBOR map end events.
 */
export const SACB_END_MAP_EVENT_TYPE = "endMap";

/**
 * Concrete SACB event marking the end of a CBOR map.
 */
export class EndMapEvent extends SACBEvent<typeof SACB_END_MAP_EVENT_TYPE> implements EndMapSACBEventInterface {
  constructor() {
    super(SACB_END_MAP_EVENT_TYPE);
  }
}
