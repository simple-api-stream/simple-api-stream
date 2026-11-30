import type {
  EndArraySAMPEventInterface,
  EndDocumentSAMPEventInterface,
  EndMapSAMPEventInterface,
  ErrorSAMPEventInterface,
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
