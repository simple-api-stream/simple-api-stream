import type { FloatPrecision } from "../event-interface/index.js";

/**
 * Imperative builder interface implemented by `ResolveToEventReadableStream`.
 */
export interface SAMPResolver {
  /** Emits a `startDocument` event. */
  startDocument(): void
  /** Emits an `endDocument` event. */
  endDocument(): void
  /** Emits a `startArray` event. */
  startArray(length?: number): void
  /** Emits an `endArray` event. */
  endArray(): void
  /** Emits a `startMap` event. */
  startMap(length?: number): void
  /** Emits an `endMap` event. */
  endMap(): void
  /** Emits an integer `value` event. */
  valueInteger(value: number | bigint): void
  /** Emits a floating-point `value` event. */
  valueFloat(value: number, precision?: FloatPrecision): void
  /** Emits a UTF-8 string `value` event. */
  valueString(value: string): void
  /** Emits a binary `value` event. */
  valueBytes(value: Uint8Array): void
  /** Emits a boolean `value` event. */
  valueBoolean(value: boolean): void
  /** Emits a `null` (`nil`) `value` event. */
  valueNull(): void
  /** Emits an extension (`ext`) `value` event. */
  valueExt(extType: number, value: Uint8Array): void
  /** Closes the underlying stream (idempotent). */
  close(): void
}
