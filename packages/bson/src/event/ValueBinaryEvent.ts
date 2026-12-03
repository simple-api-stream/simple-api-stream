import type { ValueBinarySABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON binary data value (type `0x05`).
 */
export class ValueBinaryEvent extends SABEvent<"valueBinary"> implements ValueBinarySABEventInterface {
  value: Uint8Array<ArrayBuffer>;
  subtype: number;
  /**
   * Creates a new `ValueBinaryEvent`.
   *
   * @param value Binary payload bytes.
   * @param subtype BSON binary subtype byte (default: `0`).
   */
  constructor(value: Uint8Array, subtype = 0) {
    super("valueBinary");
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
    this.subtype = subtype;
  }
}
