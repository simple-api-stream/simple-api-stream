import type { ValueNullSAJEventInterface } from "../event-interface/index.js";
import { ValueEvent } from "./ValueEvent.js";

/**
 * Event class representing a JSON `null` value.
 */
export class ValueNullEvent extends ValueEvent<"null"> implements ValueNullSAJEventInterface {
  /**
   * Creates a new `ValueNullEvent`.
   * @param type The JSON value type (`"null"`).
   */
  constructor(type: "null") {
    super(type, null);
  }
}
