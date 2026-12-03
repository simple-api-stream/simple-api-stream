import type { ValueBooleanSACBEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for CBOR boolean value events.
 */
export const SACB_VALUE_BOOLEAN_TYPE = "boolean";

/**
 * Concrete SACB event representing a CBOR boolean value.
 */
export class ValueBooleanEvent extends ValueEvent<typeof SACB_VALUE_BOOLEAN_TYPE> implements ValueBooleanSACBEventInterface {
  value: boolean;

  /**
   * @param value Boolean value.
   */
  constructor(value: boolean) {
    super(SACB_VALUE_BOOLEAN_TYPE);
    this.value = value;
  }
}
