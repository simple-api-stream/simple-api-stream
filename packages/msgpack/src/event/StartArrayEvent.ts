import type { StartArraySAMPEventInterface } from "../event-interface/index.js";
import { SAMPEvent } from "./SAMPEvent.js";

/**
 * Event name constant for MessagePack array start events.
 */
export const SAMP_START_ARRAY_EVENT_TYPE = "startArray";

/**
 * Concrete SAMP event marking the start of a MessagePack array.
 */
export class StartArrayEvent extends SAMPEvent<typeof SAMP_START_ARRAY_EVENT_TYPE> implements StartArraySAMPEventInterface {
  length?: number;

  /**
   * @param length Optional definite number of elements in the array.
   */
  constructor(length?: number) {
    super(SAMP_START_ARRAY_EVENT_TYPE);
    if (length !== undefined) this.length = length;
  }
}
