import type { SAMP_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";
import type { SAMP_VALUE_INTEGER_TYPE } from "../event/ValueIntegerEvent.js";

/**
 * SAMP event representing a MessagePack integer value.
 */
export interface ValueIntegerSAMPEventInterface {
  name: typeof SAMP_VALUE_EVENT_TYPE
  type: typeof SAMP_VALUE_INTEGER_TYPE
  value: number | bigint
}
