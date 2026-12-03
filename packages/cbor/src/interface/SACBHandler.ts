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
 * Callback handler interface for receiving SACB events from `BinaryToEventParser`
 * or `BinaryToEventWritableStream`.
 */
export interface SACBHandler {
  /**
   * Called at the start of a CBOR document.
   * @param event Start-document event.
   */
  onStartDocument?(event: StartDocumentSACBEventInterface): void
  /**
   * Called at the end of a CBOR document.
   * @param event End-document event.
   */
  onEndDocument?(event: EndDocumentSACBEventInterface): void
  /**
   * Called when a CBOR array starts.
   * @param event Start-array event.
   */
  onStartArray?(event: StartArraySACBEventInterface): void
  /**
   * Called when a CBOR array ends.
   * @param event End-array event.
   */
  onEndArray?(event: EndArraySACBEventInterface): void
  /**
   * Called when a CBOR map starts.
   * @param event Start-map event.
   */
  onStartMap?(event: StartMapSACBEventInterface): void
  /**
   * Called when a CBOR map ends.
   * @param event End-map event.
   */
  onEndMap?(event: EndMapSACBEventInterface): void
  /**
   * Called when a CBOR semantic tag is encountered.
   * @param event Semantic tag event.
   */
  onTag?(event: TagSACBEventInterface): void
  /**
   * Called when a CBOR primitive value is encountered.
   * @param event Primitive value event.
   */
  onValue?(event: ValueSACBEventInterface): void
  /**
   * Called when an inline `ErrorEvent` is emitted (`errorToEvent: true`).
   * @param event Inline error event.
   */
  onErrorEvent?(event: ErrorSACBEventInterface): void
  /**
   * Called when a parse error occurs (`errorToEvent: false`).
   * @param error Parse error value.
   */
  onError?(error: unknown): void
}
