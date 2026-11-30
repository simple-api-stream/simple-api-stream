import type { SACB_END_ARRAY_EVENT_TYPE } from "../event/EndArrayEvent.js";

/**
 * SACB event emitted when a CBOR array ends.
 */
export interface EndArraySACBEventInterface {
  name: typeof SACB_END_ARRAY_EVENT_TYPE
}
