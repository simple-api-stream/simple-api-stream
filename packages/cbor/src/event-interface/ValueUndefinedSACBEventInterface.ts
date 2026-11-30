import type { SACB_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";
import type { SACB_VALUE_UNDEFINED_TYPE } from "../event/ValueUndefinedEvent.js";

/**
 * SACB event representing CBOR `undefined` (Major Type 7, AI 23).
 */
export interface ValueUndefinedSACBEventInterface {
  name: typeof SACB_VALUE_EVENT_TYPE
  type: typeof SACB_VALUE_UNDEFINED_TYPE
  value: undefined
}
