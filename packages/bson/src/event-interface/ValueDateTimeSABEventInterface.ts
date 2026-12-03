/**
 * SAB event emitted for a BSON UTC datetime value in milliseconds since the Unix epoch (type `0x09`).
 */
export interface ValueDateTimeSABEventInterface {
  name: "valueDateTime"
  value: bigint
}
