import type { ValueDecimal128SABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON 128-bit IEEE 754-2008 decimal floating-point value (type `0x13`).
 */
export class ValueDecimal128Event extends SABEvent<"valueDecimal128"> implements ValueDecimal128SABEventInterface {
  value: Uint8Array<ArrayBuffer>;
  /**
   * Creates a new `ValueDecimal128Event`.
   *
   * @param value 16-byte little-endian IEEE 754-2008 Decimal128 buffer.
   */
  constructor(value: Uint8Array) {
    super("valueDecimal128");
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
  }
}
