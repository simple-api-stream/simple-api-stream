import type { ValueBooleanSAMPEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for MessagePack boolean value events.
 */
export const SAMP_VALUE_BOOLEAN_TYPE = "boolean";

/**
 * Concrete SAMP event representing a MessagePack boolean value.
 */
export class ValueBooleanEvent extends ValueEvent<typeof SAMP_VALUE_BOOLEAN_TYPE> implements ValueBooleanSAMPEventInterface {
  value: boolean;

  /**
   * @param value Boolean value.
   */
  constructor(value: boolean) {
    super(SAMP_VALUE_BOOLEAN_TYPE);
    this.value = value;
  }
}
