import type { SACB_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";
import type { SACB_VALUE_SIMPLE_TYPE } from "../event/ValueSimpleEvent.js";

/**
 * SACB event representing an unassigned CBOR simple value (Major Type 7, 0..19 or 32..255).
 */
export interface ValueSimpleSACBEventInterface {
  name: typeof SACB_VALUE_EVENT_TYPE
  type: typeof SACB_VALUE_SIMPLE_TYPE
  value: number
}
