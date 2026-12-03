/**
 * SAB event emitted for a BSON signed 64-bit integer value (type `0x12`).
 */
export interface ValueInt64SABEventInterface {
  name: "valueInt64"
  value: bigint
}
