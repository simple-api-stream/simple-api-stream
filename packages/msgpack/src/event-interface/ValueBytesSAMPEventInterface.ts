import type { SAMP_VALUE_BYTES_TYPE } from "../event/ValueBytesEvent.js";
import type { SAMP_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";

/**
 * SAMP event representing a MessagePack binary (`bin`) value.
 */
export interface ValueBytesSAMPEventInterface {
  name: typeof SAMP_VALUE_EVENT_TYPE
  type: typeof SAMP_VALUE_BYTES_TYPE
  value: Uint8Array
}
