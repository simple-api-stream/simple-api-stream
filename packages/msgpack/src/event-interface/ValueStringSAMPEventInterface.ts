import type { SAMP_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";
import type { SAMP_VALUE_STRING_TYPE } from "../event/ValueStringEvent.js";

/**
 * SAMP event representing a MessagePack UTF-8 string value.
 */
export interface ValueStringSAMPEventInterface {
  name: typeof SAMP_VALUE_EVENT_TYPE
  type: typeof SAMP_VALUE_STRING_TYPE
  value: string
}
