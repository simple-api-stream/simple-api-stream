import type { ValueNumberSAJEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Event class representing a JSON number value.
 */
export class ValueNumberEvent extends ValueEvent<"number"> implements ValueNumberSAJEventInterface {
  /**
   * Creates a new `ValueNumberEvent`.
   * @param type The JSON value type (`"number"`).
   * @param value The numeric value.
   */
  constructor(type: "number", value: number) {
    super(type, value);
  }
}
