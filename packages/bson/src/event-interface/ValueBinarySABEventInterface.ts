/**
 * SAB event emitted for a BSON binary data value (type `0x05`).
 */
export interface ValueBinarySABEventInterface {
  name: "valueBinary"
  value: Uint8Array<ArrayBuffer>
  subtype: number
}
