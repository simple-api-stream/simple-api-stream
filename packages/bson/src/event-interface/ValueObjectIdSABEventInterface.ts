/**
 * SAB event emitted for a BSON 12-byte ObjectId value (type `0x07`).
 */
export interface ValueObjectIdSABEventInterface {
  name: "valueObjectId"
  value: Uint8Array<ArrayBuffer>
}
