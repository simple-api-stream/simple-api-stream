/**
 * SAPB event emitted for a Protobuf wire-type 2 (length-delimited / LEN) field.
 */
export interface FieldLengthDelimitedSAPBEventInterface {
  name: "fieldLengthDelimited"
  fieldNumber: number
  value: Uint8Array<ArrayBuffer>
}
