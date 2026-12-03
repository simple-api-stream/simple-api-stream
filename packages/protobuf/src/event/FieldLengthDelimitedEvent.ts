import type { FieldLengthDelimitedSAPBEventInterface } from "../event-interface/index.js";
import { SAPBEvent } from "./SAPBEvent.js";

/**
 * Concrete SAPB event carrying a Protobuf wire-type 2 (length-delimited / LEN) field payload.
 */
export class FieldLengthDelimitedEvent
  extends SAPBEvent<"fieldLengthDelimited">
  implements FieldLengthDelimitedSAPBEventInterface {
  fieldNumber: number;
  value: Uint8Array<ArrayBuffer>;

  /**
   * Creates a new `FieldLengthDelimitedEvent`.
   *
   * @param fieldNumber Protobuf field number.
   * @param value Raw length-delimited payload bytes.
   */
  constructor(fieldNumber: number, value: Uint8Array) {
    super("fieldLengthDelimited");
    this.fieldNumber = fieldNumber;
    const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
    copy.set(value);
    this.value = copy;
  }
}
