import type { ValueBooleanSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON boolean value (type `0x08`).
 */
export class ValueBooleanEvent extends SABEvent<"valueBoolean"> implements ValueBooleanSABEventInterface {
  value: boolean;
  /**
   * Creates a new `ValueBooleanEvent`.
   *
   * @param value Boolean value.
   */
  constructor(value: boolean) {
    super("valueBoolean");
    this.value = value;
  }
}
