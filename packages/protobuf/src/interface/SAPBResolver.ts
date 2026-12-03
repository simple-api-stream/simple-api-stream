/**
 * Imperative event resolver interface for programmatically emitting SAPB events.
 */
export interface SAPBResolver {
  startDocument(): void
  endDocument(): void
  startMessage(): void
  endMessage(): void
  /**
   * Emits a varint field event (wire type 0).
   *
   * @param fieldNumber Protobuf field number.
   * @param value Unsigned 64-bit integer value.
   */
  fieldVarint(fieldNumber: number, value: bigint | number): void
  /**
   * Emits a 64-bit fixed-width field event (wire type 1).
   *
   * @param fieldNumber Protobuf field number.
   * @param value 8-byte little-endian payload.
   */
  fieldFixed64(fieldNumber: number, value: Uint8Array): void
  /**
   * Emits a length-delimited field event (wire type 2).
   *
   * @param fieldNumber Protobuf field number.
   * @param value Raw bytes or UTF-8 string payload.
   */
  fieldLengthDelimited(fieldNumber: number, value: Uint8Array | string): void
  /**
   * Emits a 32-bit fixed-width field event (wire type 5).
   *
   * @param fieldNumber Protobuf field number.
   * @param value 4-byte little-endian payload.
   */
  fieldFixed32(fieldNumber: number, value: Uint8Array): void
  /**
   * Emits a deprecated group start event (wire type 3).
   *
   * @param fieldNumber Protobuf field number of the group.
   */
  startGroup(fieldNumber: number): void
  /**
   * Emits a deprecated group end event (wire type 4).
   *
   * @param fieldNumber Protobuf field number of the group.
   */
  endGroup(fieldNumber: number): void
  close(): void
}
