/**
 * SAB event emitted for a BSON regular expression value (type `0x0B`).
 */
export interface ValueRegExpSABEventInterface {
  name: "valueRegExp"
  pattern: string
  options: string
}
