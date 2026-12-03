import type { FloatPrecision } from "../event-interface/index.js";

/**
 * Imperative builder interface implemented by `ResolveToEventReadableStream`.
 */
export interface SACBResolver {
  /** Emits a `startDocument` event. */
  startDocument(): void
  /** Emits an `endDocument` event. */
  endDocument(): void
  /**
   * Emits a `startArray` event.
   * @param length Optional definite number of elements in the array.
   * @param indefinite Whether to encode the array using indefinite-length encoding.
   */
  startArray(length?: number, indefinite?: boolean): void
  /** Emits an `endArray` event. */
  endArray(): void
  /**
   * Emits a `startMap` event.
   * @param length Optional definite number of key-value pairs in the map.
   * @param indefinite Whether to encode the map using indefinite-length encoding.
   */
  startMap(length?: number, indefinite?: boolean): void
  /** Emits an `endMap` event. */
  endMap(): void
  /**
   * Emits a `tag` event.
   * @param tag CBOR semantic tag number.
   */
  tag(tag: number | bigint): void
  /**
   * Emits an integer `value` event.
   * @param value Integer value to emit.
   */
  valueInteger(value: number | bigint): void
  /**
   * Emits a floating-point `value` event.
   * @param value Floating-point value to emit.
   * @param precision Optional IEEE 754 floating-point encoding precision.
   */
  valueFloat(value: number, precision?: FloatPrecision): void
  /**
   * Emits a UTF-8 string `value` event.
   * @param value UTF-8 string value to emit.
   */
  valueString(value: string): void
  /**
   * Emits a byte string `value` event.
   * @param value Byte string value to emit.
   */
  valueBytes(value: Uint8Array): void
  /**
   * Emits a boolean `value` event.
   * @param value Boolean value to emit.
   */
  valueBoolean(value: boolean): void
  /** Emits a `null` `value` event. */
  valueNull(): void
  /** Emits an `undefined` `value` event. */
  valueUndefined(): void
  /**
   * Emits a simple `value` event.
   * @param value CBOR simple value code to emit.
   */
  valueSimple(value: number): void
  /** Closes the underlying stream (idempotent). */
  close(): void
}
