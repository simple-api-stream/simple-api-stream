/**
 * Event emitted for each decoded `key=value` (or bare `key`) entry in an `application/x-www-form-urlencoded` stream.
 */
export interface EntrySAUEventInterface {
  readonly name: "entry"
  /** Decoded field name. */
  readonly key: string
  /** Decoded field value (`""` when omitted or empty). */
  readonly value: string
  /**
   * Whether an explicit `=` delimiter was present (`true` for `a=1` and `a=`, `false` for bare `a`).
   * Optional when constructing plain event objects manually (defaults to `true` during serialization).
   */
  readonly hasValue?: boolean
}
