import type { SAMP_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";
import type { SAMP_VALUE_EXT_TYPE } from "../event/ValueExtEvent.js";

/**
 * SAMP event representing a MessagePack extension (`ext`) value.
 */
export interface ValueExtSAMPEventInterface {
  name: typeof SAMP_VALUE_EVENT_TYPE
  type: typeof SAMP_VALUE_EXT_TYPE
  /** Signed 8-bit extension type (`-128..127`; `-1` is reserved for Timestamp). */
  extType: number
  value: Uint8Array
}
