import type { StartArraySACBEventInterface } from "../event-interface/index.js";
import { SACBEvent } from "./SACBEvent.js";

/**
 * Event name constant for CBOR array start events.
 */
export const SACB_START_ARRAY_EVENT_TYPE = "startArray";

/**
 * Concrete SACB event marking the start of a CBOR array.
 */
export class StartArrayEvent extends SACBEvent<typeof SACB_START_ARRAY_EVENT_TYPE> implements StartArraySACBEventInterface {
  length?: number;
  indefinite?: boolean;

  /**
   * @param length Optional definite number of elements in the array.
   * @param indefinite Whether the array uses indefinite-length encoding.
   */
  constructor(length?: number, indefinite?: boolean) {
    super(SACB_START_ARRAY_EVENT_TYPE);
    if (length !== undefined) this.length = length;
    if (indefinite !== undefined) this.indefinite = indefinite;
  }
}
