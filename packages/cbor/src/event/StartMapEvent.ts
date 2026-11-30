import type { StartMapSACBEventInterface } from "../event-interface/index.js";
import { SACBEvent } from "./SACBEvent.js";

/**
 * Event name constant for CBOR map start events.
 */
export const SACB_START_MAP_EVENT_TYPE = "startMap";

/**
 * Concrete SACB event marking the start of a CBOR map.
 */
export class StartMapEvent extends SACBEvent<typeof SACB_START_MAP_EVENT_TYPE> implements StartMapSACBEventInterface {
  length?: number;
  indefinite?: boolean;

  constructor(length?: number, indefinite?: boolean) {
    super(SACB_START_MAP_EVENT_TYPE);
    if (length !== undefined) this.length = length;
    if (indefinite !== undefined) this.indefinite = indefinite;
  }
}
