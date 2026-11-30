import type { SACB_VALUE_BOOLEAN_TYPE } from "../event/ValueBooleanEvent.js";
import type { SACB_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";

/**
 * SACB event representing a CBOR boolean (`false` / `true`, Major Type 7, AI 20/21).
 */
export interface ValueBooleanSACBEventInterface {
  name: typeof SACB_VALUE_EVENT_TYPE
  type: typeof SACB_VALUE_BOOLEAN_TYPE
  value: boolean
}
