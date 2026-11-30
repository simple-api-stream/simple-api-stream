import type { SACB_VALUE_BYTES_TYPE } from "../event/ValueBytesEvent.js";
import type { SACB_VALUE_EVENT_TYPE } from "../event/ValueEvent.js";

/**
 * SACB event representing a CBOR byte string (Major Type 2).
 */
export interface ValueBytesSACBEventInterface {
  name: typeof SACB_VALUE_EVENT_TYPE
  type: typeof SACB_VALUE_BYTES_TYPE
  value: Uint8Array
}
