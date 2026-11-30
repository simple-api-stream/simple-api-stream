import type { ValueNullSAMPEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Value type constant for MessagePack `nil` (`null`) value events.
 */
export const SAMP_VALUE_NULL_TYPE = "null";

/**
 * Concrete SAMP event representing MessagePack `nil` (`null`).
 */
export class ValueNullEvent extends ValueEvent<typeof SAMP_VALUE_NULL_TYPE> implements ValueNullSAMPEventInterface {
  readonly value = null;

  constructor() {
    super(SAMP_VALUE_NULL_TYPE);
  }
}
