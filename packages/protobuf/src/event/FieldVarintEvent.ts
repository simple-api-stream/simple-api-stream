import type { FieldVarintSAPBEventInterface } from "../event-interface/index.js";
import { SAPBEvent } from "./SAPBEvent.js";

/**
 * Concrete SAPB event carrying a Protobuf wire-type 0 (VARINT) field value.
 */
export class FieldVarintEvent extends SAPBEvent<"fieldVarint"> implements FieldVarintSAPBEventInterface {
  fieldNumber: number;
  value: bigint;

  /**
   * Creates a new `FieldVarintEvent`.
   *
   * @param fieldNumber Protobuf field number.
   * @param value Unsigned 64-bit varint value.
   */
  constructor(fieldNumber: number, value: bigint) {
    super("fieldVarint");
    this.fieldNumber = fieldNumber;
    this.value = value;
  }
}
