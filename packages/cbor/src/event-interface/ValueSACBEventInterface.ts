/**
 * IEEE 754 floating-point precision in bits for CBOR float items.
 */
export type FloatPrecision = 16 | 32 | 64;

/**
 * SACB event representing a CBOR unsigned or negative integer (Major Types 0 and 1).
 */
export interface ValueIntegerSACBEventInterface {
  name: "value"
  type: "integer"
  value: number | bigint
}

/**
 * SACB event representing a CBOR floating-point number (Major Type 7, AI 25/26/27).
 */
export interface ValueFloatSACBEventInterface {
  name: "value"
  type: "float"
  value: number
  precision?: FloatPrecision
}

/**
 * SACB event representing a CBOR UTF-8 text string (Major Type 3).
 */
export interface ValueStringSACBEventInterface {
  name: "value"
  type: "string"
  value: string
}

/**
 * SACB event representing a CBOR byte string (Major Type 2).
 */
export interface ValueBytesSACBEventInterface {
  name: "value"
  type: "bytes"
  value: Uint8Array
}

/**
 * SACB event representing a CBOR boolean (`false` / `true`, Major Type 7, AI 20/21).
 */
export interface ValueBooleanSACBEventInterface {
  name: "value"
  type: "boolean"
  value: boolean
}

/**
 * SACB event representing CBOR `null` (Major Type 7, AI 22).
 */
export interface ValueNullSACBEventInterface {
  name: "value"
  type: "null"
  value: null
}

/**
 * SACB event representing CBOR `undefined` (Major Type 7, AI 23).
 */
export interface ValueUndefinedSACBEventInterface {
  name: "value"
  type: "undefined"
  value: undefined
}

/**
 * SACB event representing an unassigned CBOR simple value (Major Type 7, 0..19 or 32..255).
 */
export interface ValueSimpleSACBEventInterface {
  name: "value"
  type: "simple"
  value: number
}

/**
 * Union of all primitive value SACB events.
 */
export type ValueSACBEventInterface
  = ValueIntegerSACBEventInterface
    | ValueFloatSACBEventInterface
    | ValueStringSACBEventInterface
    | ValueBytesSACBEventInterface
    | ValueBooleanSACBEventInterface
    | ValueNullSACBEventInterface
    | ValueUndefinedSACBEventInterface
    | ValueSimpleSACBEventInterface;
