import type { ValueBytesSACBEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for CBOR byte string value events.
 */
export const SACB_VALUE_BYTES_TYPE = "bytes";

/**
 * Concrete SACB event representing a CBOR byte string value.
 */
export class ValueBytesEvent extends ValueEvent<typeof SACB_VALUE_BYTES_TYPE> implements ValueBytesSACBEventInterface {
  value: Uint8Array;

  /**
   * @param value Byte string payload.
   */
  constructor(value: Uint8Array) {
    super(SACB_VALUE_BYTES_TYPE);
    this.value = value;
  }
}
