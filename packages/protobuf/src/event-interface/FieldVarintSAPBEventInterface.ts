/**
 * SAPB event emitted for a Protobuf wire-type 0 (VARINT) field.
 */
export interface FieldVarintSAPBEventInterface {
  name: "fieldVarint"
  fieldNumber: number
  value: bigint
}
