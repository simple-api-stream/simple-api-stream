import type { ValueInt32SABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON signed 32-bit integer value (type `0x10`).
 */
export class ValueInt32Event extends SABEvent<"valueInt32"> implements ValueInt32SABEventInterface {
  value: number;
  /**
   * Creates a new `ValueInt32Event`.
   *
   * @param value Signed 32-bit integer value.
   */
  constructor(value: number) {
    super("valueInt32");
    this.value = value;
  }
}
