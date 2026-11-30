import type { SAMP_VALUE_BOOLEAN_TYPE } from "../event/ValueBooleanEvent.js";
import type { SAMP_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";

/**
 * SAMP event representing a MessagePack boolean value.
 */
export interface ValueBooleanSAMPEventInterface {
  name: typeof SAMP_VALUE_EVENT_TYPE
  type: typeof SAMP_VALUE_BOOLEAN_TYPE
  value: boolean
}
