import type { EndArraySACBEventInterface } from "../event-interface/index.js";
import { SACBEvent } from "./SACBEvent.js";

/**
 * Event name constant for CBOR array end events.
 */
export const SACB_END_ARRAY_EVENT_TYPE = "endArray";

/**
 * Concrete SACB event marking the end of a CBOR array.
 */
export class EndArrayEvent extends SACBEvent<typeof SACB_END_ARRAY_EVENT_TYPE> implements EndArraySACBEventInterface {
  constructor() {
    super(SACB_END_ARRAY_EVENT_TYPE);
  }
}
