import type { FloatPrecision } from "../event-interface/index.js";

/**
 * Imperative builder interface implemented by `ResolveToEventReadableStream`.
 */
export interface SAMPResolver {
  /** Emits a `startDocument` event. */
  startDocument(): void
  /** Emits an `endDocument` event. */
  endDocument(): void
  /**
   * Emits a `startArray` event.
   * @param length Optional definite number of elements in the array.
   */
  startArray(length?: number): void
  /** Emits an `endArray` event. */
  endArray(): void
  /**
   * Emits a `startMap` event.
   * @param length Optional definite number of key-value pairs in the map.
   */
  startMap(length?: number): void
  /** Emits an `endMap` event. */
  endMap(): void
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
   * Emits a binary `value` event.
   * @param value Binary byte array value to emit.
   */
  valueBytes(value: Uint8Array): void
  /**
   * Emits a boolean `value` event.
   * @param value Boolean value to emit.
   */
  valueBoolean(value: boolean): void
  /** Emits a `null` (`nil`) `value` event. */
  valueNull(): void
  /**
   * Emits an extension (`ext`) `value` event.
   * @param extType MessagePack extension type code (`-128..127`).
   * @param value Raw extension payload bytes.
   */
  valueExt(extType: number, value: Uint8Array): void
  /** Closes the underlying stream (idempotent). */
  close(): void
}
