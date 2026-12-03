import type { ValueStringSACBEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for CBOR text string value events.
 */
export const SACB_VALUE_STRING_TYPE = "string";

/**
 * Concrete SACB event representing a CBOR UTF-8 text string value.
 */
export class ValueStringEvent extends ValueEvent<typeof SACB_VALUE_STRING_TYPE> implements ValueStringSACBEventInterface {
  value: string;

  /**
   * @param value UTF-8 string value.
   */
  constructor(value: string) {
    super(SACB_VALUE_STRING_TYPE);
    this.value = value;
  }
}
