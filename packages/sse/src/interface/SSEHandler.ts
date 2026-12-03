import type {
  CommentSSEEventInterface,
  EndDocumentSSEEventInterface,
  MessageSSEEventInterface,
  StartDocumentSSEEventInterface,
} from "../event-interface/index.js";

/**
 * Callback interface for consuming SSE events via `TextToEventWritableStream`.
 */
export interface SSEHandler {
  onStartDocument?: (event: StartDocumentSSEEventInterface) => void | Promise<void>
  onEndDocument?: (event: EndDocumentSSEEventInterface) => void | Promise<void>
  onMessage?: (event: MessageSSEEventInterface) => void | Promise<void>
  onComment?: (event: CommentSSEEventInterface) => void | Promise<void>
}
