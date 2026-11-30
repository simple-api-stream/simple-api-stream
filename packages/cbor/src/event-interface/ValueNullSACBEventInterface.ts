import type { SACB_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";
import type { SACB_VALUE_NULL_TYPE } from "../event/ValueNullEvent.js";

/**
 * SACB event representing CBOR `null` (Major Type 7, AI 22).
 */
export interface ValueNullSACBEventInterface {
  name: typeof SACB_VALUE_EVENT_TYPE
  type: typeof SACB_VALUE_NULL_TYPE
  value: null
}
