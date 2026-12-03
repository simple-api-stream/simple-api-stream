/**
 * SAB event emitted for a BSON internal MongoDB timestamp value (type `0x11`).
 */
export interface ValueTimestampSABEventInterface {
  name: "valueTimestamp"
  t: number
  i: number
}
