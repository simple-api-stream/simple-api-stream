import type { ValueIntegerSACBEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for CBOR integer value events.
 */
export const SACB_VALUE_INTEGER_TYPE = "integer";

/**
 * Concrete SACB event representing a CBOR integer value.
 */
export class ValueIntegerEvent extends ValueEvent<typeof SACB_VALUE_INTEGER_TYPE> implements ValueIntegerSACBEventInterface {
  value: number | bigint;

  /**
   * @param value Integer value.
   */
  constructor(value: number | bigint) {
    super(SACB_VALUE_INTEGER_TYPE);
    this.value = value;
  }
}
