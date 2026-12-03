import type { ValueObjectIdSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON 12-byte ObjectId value (type `0x07`).
 */
export class ValueObjectIdEvent extends SABEvent<"valueObjectId"> implements ValueObjectIdSABEventInterface {
  value: Uint8Array<ArrayBuffer>;
  /**
   * Creates a new `ValueObjectIdEvent`.
   *
   * @param value 12-byte ObjectId buffer.
   */
  constructor(value: Uint8Array) {
    super("valueObjectId");
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
  }
}
