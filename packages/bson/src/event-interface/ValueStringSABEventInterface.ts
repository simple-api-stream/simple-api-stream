/**
 * SAB event emitted for a BSON UTF-8 string value (type `0x02`).
 */
export interface ValueStringSABEventInterface {
  name: "valueString"
  value: string
}
