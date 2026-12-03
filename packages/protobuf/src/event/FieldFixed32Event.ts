import type { FieldFixed32SAPBEventInterface } from "../event-interface/index.js";
import { SAPBEvent } from "./SAPBEvent.js";

/**
 * Concrete SAPB event carrying a Protobuf wire-type 5 (32-bit / I32) field value.
 */
export class FieldFixed32Event extends SAPBEvent<"fieldFixed32"> implements FieldFixed32SAPBEventInterface {
  fieldNumber: number;
  value: Uint8Array<ArrayBuffer>;

  /**
   * Creates a new `FieldFixed32Event`.
   *
   * @param fieldNumber Protobuf field number.
   * @param value 4-byte little-endian payload.
   */
  constructor(fieldNumber: number, value: Uint8Array) {
    super("fieldFixed32");
    this.fieldNumber = fieldNumber;
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
  }
}
