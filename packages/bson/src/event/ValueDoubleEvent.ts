import type { ValueDoubleSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON 64-bit IEEE 754 floating-point value (type `0x01`).
 */
export class ValueDoubleEvent extends SABEvent<"valueDouble"> implements ValueDoubleSABEventInterface {
  value: number;
  /**
   * Creates a new `ValueDoubleEvent`.
   *
   * @param value 64-bit IEEE 754 floating-point value.
   */
  constructor(value: number) {
    super("valueDouble");
    this.value = value;
  }
}
