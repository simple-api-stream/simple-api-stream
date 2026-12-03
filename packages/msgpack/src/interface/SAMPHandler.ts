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
 * Callback handler interface for receiving SAMP events from `BinaryToEventParser`
 * or `BinaryToEventWritableStream`.
 */
export interface SAMPHandler {
  /**
   * Called at the start of a MessagePack document.
   * @param event Start-document event.
   */
  onStartDocument?(event: StartDocumentSAMPEventInterface): void
  /**
   * Called at the end of a MessagePack document.
   * @param event End-document event.
   */
  onEndDocument?(event: EndDocumentSAMPEventInterface): void
  /**
   * Called when a MessagePack array starts.
   * @param event Start-array event.
   */
  onStartArray?(event: StartArraySAMPEventInterface): void
  /**
   * Called when a MessagePack array ends.
   * @param event End-array event.
   */
  onEndArray?(event: EndArraySAMPEventInterface): void
  /**
   * Called when a MessagePack map starts.
   * @param event Start-map event.
   */
  onStartMap?(event: StartMapSAMPEventInterface): void
  /**
   * Called when a MessagePack map ends.
   * @param event End-map event.
   */
  onEndMap?(event: EndMapSAMPEventInterface): void
  /**
   * Called when a MessagePack primitive or extension value is encountered.
   * @param event Primitive or extension value event.
   */
  onValue?(event: ValueSAMPEventInterface): void
  /**
   * Called when an inline `ErrorEvent` is emitted (`errorToEvent: true`).
   * @param event Inline error event.
   */
  onErrorEvent?(event: ErrorSAMPEventInterface): void
  /**
   * Called when a parse error occurs (`errorToEvent: false`).
   * @param error Parse error value.
   */
  onError?(error: unknown): void
}
