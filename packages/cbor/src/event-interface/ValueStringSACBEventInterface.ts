import type { SACB_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";
import type { SACB_VALUE_STRING_TYPE } from "../event/ValueStringEvent.js";

/**
 * SACB event representing a CBOR UTF-8 text string (Major Type 3).
 */
export interface ValueStringSACBEventInterface {
  name: typeof SACB_VALUE_EVENT_TYPE
  type: typeof SACB_VALUE_STRING_TYPE
  value: string
}
