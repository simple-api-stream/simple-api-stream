import type { ValueUndefinedSACBEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for CBOR `undefined` value events.
 */
export const SACB_VALUE_UNDEFINED_TYPE = "undefined";

/**
 * Concrete SACB event representing CBOR `undefined`.
 */
export class ValueUndefinedEvent extends ValueEvent<typeof SACB_VALUE_UNDEFINED_TYPE> implements ValueUndefinedSACBEventInterface {
  readonly value = undefined;

  constructor() {
    super(SACB_VALUE_UNDEFINED_TYPE);
  }
}
