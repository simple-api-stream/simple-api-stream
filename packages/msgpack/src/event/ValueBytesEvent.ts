import type { ValueBytesSAMPEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for MessagePack binary (`bin`) value events.
 */
export const SAMP_VALUE_BYTES_TYPE = "bytes";

/**
 * Concrete SAMP event representing a MessagePack binary value.
 */
export class ValueBytesEvent extends ValueEvent<typeof SAMP_VALUE_BYTES_TYPE> implements ValueBytesSAMPEventInterface {
  value: Uint8Array;

  /**
   * @param value Binary byte array payload.
   */
  constructor(value: Uint8Array) {
    super(SAMP_VALUE_BYTES_TYPE);
    this.value = value;
  }
}
