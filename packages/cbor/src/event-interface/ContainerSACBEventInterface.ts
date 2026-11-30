/**
 * SACB event emitted when a CBOR array starts (Major Type 4).
 */
export interface StartArraySACBEventInterface {
  name: "startArray"
  /** Declared element count for definite-length arrays; `undefined` for indefinite-length arrays. */
  length?: number
  /** `true` when encoded as an indefinite-length array (`0x9F` ... `0xFF`). */
  indefinite?: boolean
}

/**
 * SACB event emitted when a CBOR array ends.
 */
export interface EndArraySACBEventInterface {
  name: "endArray"
}

/**
 * SACB event emitted when a CBOR map starts (Major Type 5).
 * Map entries follow as alternating key and value event sequences until `endMap`.
 */
export interface StartMapSACBEventInterface {
  name: "startMap"
  /** Declared key-value pair count for definite-length maps; `undefined` for indefinite-length maps. */
  length?: number
  /** `true` when encoded as an indefinite-length map (`0xBF` ... `0xFF`). */
  indefinite?: boolean
}

/**
 * SACB event emitted when a CBOR map ends.
 */
export interface EndMapSACBEventInterface {
  name: "endMap"
}
