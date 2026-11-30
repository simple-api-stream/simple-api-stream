import type {
  EndArraySACBEventInterface,
  EndDocumentSACBEventInterface,
  EndMapSACBEventInterface,
  ErrorSACBEventInterface,
  StartArraySACBEventInterface,
  StartDocumentSACBEventInterface,
  StartMapSACBEventInterface,
  TagSACBEventInterface,
  ValueSACBEventInterface,
} from "../event-interface/index.js";

/**
 * Callback handler interface for receiving SACB events from `CBORBinaryToSACBParser`
 * or `CBORBinaryToSACBEventWritableStream`.
 */
export interface SACBHandler {
  /** Called at the start of a CBOR document. */
  onStartDocument?(event: StartDocumentSACBEventInterface): void
  /** Called at the end of a CBOR document. */
  onEndDocument?(event: EndDocumentSACBEventInterface): void
  /** Called when a CBOR array starts. */
  onStartArray?(event: StartArraySACBEventInterface): void
  /** Called when a CBOR array ends. */
  onEndArray?(event: EndArraySACBEventInterface): void
  /** Called when a CBOR map starts. */
  onStartMap?(event: StartMapSACBEventInterface): void
  /** Called when a CBOR map ends. */
  onEndMap?(event: EndMapSACBEventInterface): void
  /** Called when a CBOR semantic tag is encountered. */
  onTag?(event: TagSACBEventInterface): void
  /** Called when a CBOR primitive value is encountered. */
  onValue?(event: ValueSACBEventInterface): void
  /** Called when an inline `ErrorEvent` is emitted (`errorToEvent: true`). */
  onErrorEvent?(event: ErrorSACBEventInterface): void
  /** Called when a parse error occurs (`errorToEvent: false`). */
  onError?(error: unknown): void
}
