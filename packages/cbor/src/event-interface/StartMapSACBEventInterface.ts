import type { SACB_START_MAP_EVENT_TYPE } from "../event/StartMapEvent.js";

/**
 * SACB event emitted when a CBOR map starts (Major Type 5).
 * Map entries follow as alternating key and value event sequences until `endMap`.
 */
export interface StartMapSACBEventInterface {
  name: typeof SACB_START_MAP_EVENT_TYPE
  /** Declared key-value pair count for definite-length maps; `undefined` for indefinite-length maps. */
  length?: number
  /** `true` when encoded as an indefinite-length map (`0xBF` ... `0xFF`). */
  indefinite?: boolean
}
