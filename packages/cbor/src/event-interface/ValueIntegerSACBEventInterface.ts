import type { SACB_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";
import type { SACB_VALUE_INTEGER_TYPE } from "../event/ValueIntegerEvent.js";

/**
 * SACB event representing a CBOR unsigned or negative integer (Major Types 0 and 1).
 */
export interface ValueIntegerSACBEventInterface {
  name: typeof SACB_VALUE_EVENT_TYPE
  type: typeof SACB_VALUE_INTEGER_TYPE
  value: number | bigint
}
