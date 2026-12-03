import type { FloatPrecision, ValueFloatSAMPEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for MessagePack floating-point value events.
 */
export const SAMP_VALUE_FLOAT_TYPE = "float";

/**
 * Concrete SAMP event representing a MessagePack floating-point value.
 */
export class ValueFloatEvent extends ValueEvent<typeof SAMP_VALUE_FLOAT_TYPE> implements ValueFloatSAMPEventInterface {
  value: number;
  precision?: FloatPrecision;

  /**
   * @param value Floating-point value.
   * @param precision Optional IEEE 754 floating-point encoding precision.
   */
  constructor(value: number, precision?: FloatPrecision) {
    super(SAMP_VALUE_FLOAT_TYPE);
    this.value = value;
    if (precision !== undefined) this.precision = precision;
  }
}
