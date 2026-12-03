import type { ValueDateTimeSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON UTC datetime value in milliseconds since the Unix epoch (type `0x09`).
 */
export class ValueDateTimeEvent extends SABEvent<"valueDateTime"> implements ValueDateTimeSABEventInterface {
  value: bigint;
  /**
   * Creates a new `ValueDateTimeEvent`.
   *
   * @param value Milliseconds since the Unix epoch as a signed 64-bit integer.
   */
  constructor(value: bigint) {
    super("valueDateTime");
    this.value = value;
  }
}
