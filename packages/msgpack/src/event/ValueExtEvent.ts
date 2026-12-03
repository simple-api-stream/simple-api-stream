import type { ValueExtSAMPEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for MessagePack extension (`ext`) value events.
 */
export const SAMP_VALUE_EXT_TYPE = "ext";

/**
 * Concrete SAMP event representing a MessagePack extension (`ext`) value.
 */
export class ValueExtEvent extends ValueEvent<typeof SAMP_VALUE_EXT_TYPE> implements ValueExtSAMPEventInterface {
  extType: number;
  value: Uint8Array;

  /**
   * @param extType MessagePack extension type code (`-128..127`).
   * @param value Raw extension payload bytes.
   */
  constructor(extType: number, value: Uint8Array) {
    super(SAMP_VALUE_EXT_TYPE);
    this.extType = extType;
    this.value = value;
  }
}
