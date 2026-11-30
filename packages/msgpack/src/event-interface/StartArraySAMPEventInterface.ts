import type { SAMP_START_ARRAY_EVENT_TYPE } from "../event/StartArrayEvent.js";

/**
 * SAMP event emitted when a MessagePack array starts.
 */
export interface StartArraySAMPEventInterface {
  name: typeof SAMP_START_ARRAY_EVENT_TYPE
  /** Declared element count (optional when constructing events imperatively or via bridges). */
  length?: number
}
