import type { SAMP_START_MAP_EVENT_TYPE } from "../event/StartMapEvent.js";

/**
 * SAMP event emitted when a MessagePack map starts.
 * Map entries follow as alternating key and value event sequences until `endMap`.
 */
export interface StartMapSAMPEventInterface {
  name: typeof SAMP_START_MAP_EVENT_TYPE
  /** Declared key-value pair count (optional when constructing events imperatively or via bridges). */
  length?: number
}
