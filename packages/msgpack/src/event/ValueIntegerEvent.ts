import type { ValueIntegerSAMPEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for MessagePack integer value events.
 */
export const SAMP_VALUE_INTEGER_TYPE = "integer";

/**
 * Concrete SAMP event representing a MessagePack integer value.
 */
export class ValueIntegerEvent extends ValueEvent<typeof SAMP_VALUE_INTEGER_TYPE> implements ValueIntegerSAMPEventInterface {
  value: number | bigint;

  /**
   * @param value Integer value.
   */
  constructor(value: number | bigint) {
    super(SAMP_VALUE_INTEGER_TYPE);
    this.value = value;
  }
}
