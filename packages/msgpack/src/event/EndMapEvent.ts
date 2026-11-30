import type { EndMapSAMPEventInterface } from "../event-interface/index.js";
import { SAMPEvent } from "./SAMPEvent.js";

/**
 * Event name constant for MessagePack map end events.
 */
export const SAMP_END_MAP_EVENT_TYPE = "endMap";

/**
 * Concrete SAMP event marking the end of a MessagePack map.
 */
export class EndMapEvent extends SAMPEvent<typeof SAMP_END_MAP_EVENT_TYPE> implements EndMapSAMPEventInterface {
  constructor() {
    super(SAMP_END_MAP_EVENT_TYPE);
  }
}
