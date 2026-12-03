import type { FieldFixed64SAPBEventInterface } from "../event-interface/index.js";
import { SAPBEvent } from "./SAPBEvent.js";

/**
 * Concrete SAPB event carrying a Protobuf wire-type 1 (64-bit / I64) field value.
 */
export class FieldFixed64Event extends SAPBEvent<"fieldFixed64"> implements FieldFixed64SAPBEventInterface {
  fieldNumber: number;
  value: Uint8Array<ArrayBuffer>;

  /**
   * Creates a new `FieldFixed64Event`.
   *
   * @param fieldNumber Protobuf field number.
   * @param value 8-byte little-endian payload.
   */
  constructor(fieldNumber: number, value: Uint8Array) {
    super("fieldFixed64");
    this.fieldNumber = fieldNumber;
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
  }
}
