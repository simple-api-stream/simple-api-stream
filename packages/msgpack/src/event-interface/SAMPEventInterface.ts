import type {
  EndDocumentSAEventInterface,
  ErrorSAEventInterface,
  StartDocumentSAEventInterface,
} from "@simple-api-stream/core";

/**
 * SAMP event emitted at the beginning of a MessagePack document.
 */
export type StartDocumentSAMPEventInterface = StartDocumentSAEventInterface<"msgpack">;

/**
 * SAMP event emitted at the end of a MessagePack document.
 */
export interface EndDocumentSAMPEventInterface extends EndDocumentSAEventInterface {
  name: "endDocument"
}

/**
 * SAMP event representing an inline parse error emitted when `errorToEvent` is enabled.
 */
export interface ErrorSAMPEventInterface extends ErrorSAEventInterface {
  name: "error"
}

/**
 * SAMP event emitted when a MessagePack array starts.
 */
export interface StartArraySAMPEventInterface {
  name: "startArray"
  /** Declared element count (optional when constructing events imperatively or via bridges). */
  length?: number
}

/**
 * SAMP event emitted when a MessagePack array ends.
 */
export interface EndArraySAMPEventInterface {
  name: "endArray"
}

/**
 * SAMP event emitted when a MessagePack map starts.
 * Map entries follow as alternating key and value event sequences until `endMap`.
 */
export interface StartMapSAMPEventInterface {
  name: "startMap"
  /** Declared key-value pair count (optional when constructing events imperatively or via bridges). */
  length?: number
}

/**
 * SAMP event emitted when a MessagePack map ends.
 */
export interface EndMapSAMPEventInterface {
  name: "endMap"
}

/**
 * IEEE 754 floating-point precision in bits for MessagePack float items.
 */
export type FloatPrecision = 32 | 64;

/**
 * SAMP event representing a MessagePack integer value.
 */
export interface ValueIntegerSAMPEventInterface {
  name: "value"
  type: "integer"
  value: number | bigint
}

/**
 * SAMP event representing a MessagePack floating-point value (float32 or float64).
 */
export interface ValueFloatSAMPEventInterface {
  name: "value"
  type: "float"
  value: number
  precision?: FloatPrecision
}

/**
 * SAMP event representing a MessagePack UTF-8 string value.
 */
export interface ValueStringSAMPEventInterface {
  name: "value"
  type: "string"
  value: string
}

/**
 * SAMP event representing a MessagePack binary (`bin`) value.
 */
export interface ValueBytesSAMPEventInterface {
  name: "value"
  type: "bytes"
  value: Uint8Array
}

/**
 * SAMP event representing a MessagePack boolean value.
 */
export interface ValueBooleanSAMPEventInterface {
  name: "value"
  type: "boolean"
  value: boolean
}

/**
 * SAMP event representing MessagePack `nil` (`null`).
 */
export interface ValueNullSAMPEventInterface {
  name: "value"
  type: "null"
  value: null
}

/**
 * SAMP event representing a MessagePack extension (`ext`) value.
 */
export interface ValueExtSAMPEventInterface {
  name: "value"
  type: "ext"
  /** Signed 8-bit extension type (`-128..127`; `-1` is reserved for Timestamp). */
  extType: number
  value: Uint8Array
}

/**
 * Union of all primitive value SAMP events.
 */
export type ValueSAMPEventInterface =
  | ValueIntegerSAMPEventInterface
  | ValueFloatSAMPEventInterface
  | ValueStringSAMPEventInterface
  | ValueBytesSAMPEventInterface
  | ValueBooleanSAMPEventInterface
  | ValueNullSAMPEventInterface
  | ValueExtSAMPEventInterface;

/**
 * Union type of all SAMP (Simple API for MessagePack) event interfaces.
 */
export type SAMPEventInterface =
  | StartDocumentSAMPEventInterface
  | EndDocumentSAMPEventInterface
  | ErrorSAMPEventInterface
  | StartArraySAMPEventInterface
  | EndArraySAMPEventInterface
  | StartMapSAMPEventInterface
  | EndMapSAMPEventInterface
  | ValueSAMPEventInterface;
