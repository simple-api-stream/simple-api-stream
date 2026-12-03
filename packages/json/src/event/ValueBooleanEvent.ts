import type { ValueBooleanSAJEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Event class representing a JSON boolean value.
 */
export class ValueBooleanEvent extends ValueEvent<"boolean"> implements ValueBooleanSAJEventInterface {
  /**
   * Creates a new `ValueBooleanEvent`.
   * @param type The JSON value type (`"boolean"`).
   * @param value The boolean value.
   */
  constructor(type: "boolean", value: boolean) {
    super(type, value);
  }
}
