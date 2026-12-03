import type { StartMapSAMPEventInterface } from "../event-interface/index.js";
import { SAMPEvent } from "./SAMPEvent.js";

/**
 * Event name constant for MessagePack map start events.
 */
export const SAMP_START_MAP_EVENT_TYPE = "startMap";

/**
 * Concrete SAMP event marking the start of a MessagePack map.
 */
export class StartMapEvent extends SAMPEvent<typeof SAMP_START_MAP_EVENT_TYPE> implements StartMapSAMPEventInterface {
  length?: number;

  /**
   * @param length Optional definite number of key-value pairs in the map.
   */
  constructor(length?: number) {
    super(SAMP_START_MAP_EVENT_TYPE);
    if (length !== undefined) this.length = length;
  }
}
