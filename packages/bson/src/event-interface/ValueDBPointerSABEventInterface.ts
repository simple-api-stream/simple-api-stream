/**
 * SAB event emitted for a deprecated BSON DBPointer value (type `0x0C`).
 */
export interface ValueDBPointerSABEventInterface {
  name: "valueDBPointer"
  namespace: string
  oid: Uint8Array<ArrayBuffer>
}
