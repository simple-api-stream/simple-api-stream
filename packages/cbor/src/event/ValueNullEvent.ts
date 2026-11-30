import type { ValueNullSACBEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for CBOR `null` value events.
 */
export const SACB_VALUE_NULL_TYPE = "null";

/**
 * Concrete SACB event representing CBOR `null`.
 */
export class ValueNullEvent extends ValueEvent<typeof SACB_VALUE_NULL_TYPE> implements ValueNullSACBEventInterface {
  readonly value = null;

  constructor() {
    super(SACB_VALUE_NULL_TYPE);
  }
}
