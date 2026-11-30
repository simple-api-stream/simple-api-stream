import type { SAMP_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";
import type { SAMP_VALUE_NULL_TYPE } from "../event/ValueNullEvent.js";

/**
 * SAMP event representing MessagePack `nil` (`null`).
 */
export interface ValueNullSAMPEventInterface {
  name: typeof SAMP_VALUE_EVENT_TYPE
  type: typeof SAMP_VALUE_NULL_TYPE
  value: null
}
