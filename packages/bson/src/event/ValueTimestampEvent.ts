import type { ValueTimestampSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON internal MongoDB timestamp value (type `0x11`).
 */
export class ValueTimestampEvent extends SABEvent<"valueTimestamp"> implements ValueTimestampSABEventInterface {
  t: number;
  i: number;
  /**
   * Creates a new `ValueTimestampEvent`.
   *
   * @param t Unsigned 32-bit Unix timestamp in seconds.
   * @param i Unsigned 32-bit incrementing ordinal.
   */
  constructor(t: number, i: number) {
    super("valueTimestamp");
    this.t = t;
    this.i = i;
  }
}
