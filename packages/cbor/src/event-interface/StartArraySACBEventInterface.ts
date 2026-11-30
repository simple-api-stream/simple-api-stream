import type { SACB_START_ARRAY_EVENT_TYPE } from "../event/StartArrayEvent.js";

/**
 * SACB event emitted when a CBOR array starts (Major Type 4).
 */
export interface StartArraySACBEventInterface {
  name: typeof SACB_START_ARRAY_EVENT_TYPE
  /** Declared element count for definite-length arrays; `undefined` for indefinite-length arrays. */
  length?: number
  /** `true` when encoded as an indefinite-length array (`0x9F` ... `0xFF`). */
  indefinite?: boolean
}
