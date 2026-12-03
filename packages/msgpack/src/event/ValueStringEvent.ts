import type { ValueStringSAMPEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for MessagePack UTF-8 string value events.
 */
export const SAMP_VALUE_STRING_TYPE = "string";

/**
 * Concrete SAMP event representing a MessagePack UTF-8 string value.
 */
export class ValueStringEvent extends ValueEvent<typeof SAMP_VALUE_STRING_TYPE> implements ValueStringSAMPEventInterface {
  value: string;

  /**
   * @param value UTF-8 string value.
   */
  constructor(value: string) {
    super(SAMP_VALUE_STRING_TYPE);
    this.value = value;
  }
}
