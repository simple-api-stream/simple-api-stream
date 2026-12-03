import type { ValueStringSAJEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Event class representing a JSON string value.
 */
export class ValueStringEvent extends ValueEvent<"string"> implements ValueStringSAJEventInterface {
  /**
   * Creates a new `ValueStringEvent`.
   * @param type The JSON value type (`"string"`).
   * @param value The string value.
   */
  constructor(type: "string", value: string) {
    super(type, value);
  }
}
