/**
 * SAB event emitted for a BSON 128-bit IEEE 754-2008 decimal floating-point value (type `0x13`).
 */
export interface ValueDecimal128SABEventInterface {
  name: "valueDecimal128"
  value: Uint8Array<ArrayBuffer>
}
