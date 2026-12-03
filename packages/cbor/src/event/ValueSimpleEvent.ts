import type { ValueSimpleSACBEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for CBOR simple value events.
 */
export const SACB_VALUE_SIMPLE_TYPE = "simple";

/**
 * Concrete SACB event representing an unassigned CBOR simple value.
 */
export class ValueSimpleEvent extends ValueEvent<typeof SACB_VALUE_SIMPLE_TYPE> implements ValueSimpleSACBEventInterface {
  value: number;

  /**
   * @param value Unassigned CBOR simple value code (0..19 or 32..255).
   */
  constructor(value: number) {
    super(SACB_VALUE_SIMPLE_TYPE);
    this.value = value;
  }
}
