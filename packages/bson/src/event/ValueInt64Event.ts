import type { ValueInt64SABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON signed 64-bit integer value (type `0x12`).
 */
export class ValueInt64Event extends SABEvent<"valueInt64"> implements ValueInt64SABEventInterface {
  value: bigint;
  /**
   * Creates a new `ValueInt64Event`.
   *
   * @param value Signed 64-bit integer value.
   */
  constructor(value: bigint) {
    super("valueInt64");
    this.value = value;
  }
}
