import type {
  EndArraySAMPEventInterface,
  EndDocumentSAMPEventInterface,
  EndMapSAMPEventInterface,
  ErrorSAMPEventInterface,
  FloatPrecision,
  StartArraySAMPEventInterface,
  StartDocumentSAMPEventInterface,
  StartMapSAMPEventInterface,
  ValueSAMPEventInterface,
} from "../event-interface/index.js";

/**
 * Callback handler interface for receiving SAMP events from `MsgPackBinaryToSAMPParser`
 * or `MsgPackBinaryToSAMPEventWritableStream`.
 */
export interface SAMPHandler {
  /** Called at the start of a MessagePack document. */
  onStartDocument?(event: StartDocumentSAMPEventInterface): void
  /** Called at the end of a MessagePack document. */
  onEndDocument?(event: EndDocumentSAMPEventInterface): void
  /** Called when a MessagePack array starts. */
  onStartArray?(event: StartArraySAMPEventInterface): void
  /** Called when a MessagePack array ends. */
  onEndArray?(event: EndArraySAMPEventInterface): void
  /** Called when a MessagePack map starts. */
  onStartMap?(event: StartMapSAMPEventInterface): void
  /** Called when a MessagePack map ends. */
  onEndMap?(event: EndMapSAMPEventInterface): void
  /** Called when a MessagePack primitive or extension value is encountered. */
  onValue?(event: ValueSAMPEventInterface): void
  /** Called when an inline `ErrorEvent` is emitted (`errorToEvent: true`). */
  onErrorEvent?(event: ErrorSAMPEventInterface): void
  /** Called when a parse error occurs (`errorToEvent: false`). */
  onError?(error: unknown): void
}

/**
 * Imperative builder interface implemented by `ResolveToSAMPReadableStream`.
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
