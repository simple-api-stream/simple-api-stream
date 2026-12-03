/**
 * SAPB event emitted for a Protobuf wire-type 1 (64-bit / I64) field.
 */
export interface FieldFixed64SAPBEventInterface {
  name: "fieldFixed64"
  fieldNumber: number
  value: Uint8Array<ArrayBuffer>
}
