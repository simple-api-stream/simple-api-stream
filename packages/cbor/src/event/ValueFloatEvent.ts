import type { FloatPrecision, ValueFloatSACBEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for CBOR floating-point value events.
 */
export const SACB_VALUE_FLOAT_TYPE = "float";

/**
 * Concrete SACB event representing a CBOR floating-point value.
 */
export class ValueFloatEvent extends ValueEvent<typeof SACB_VALUE_FLOAT_TYPE> implements ValueFloatSACBEventInterface {
  value: number;
  precision?: FloatPrecision;

  /**
   * @param value Floating-point value.
   * @param precision Optional IEEE 754 floating-point encoding precision.
   */
  constructor(value: number, precision?: FloatPrecision) {
    super(SACB_VALUE_FLOAT_TYPE);
    this.value = value;
    if (precision !== undefined) this.precision = precision;
  }
}
