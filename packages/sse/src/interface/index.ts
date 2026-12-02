import type {
  CommentSSEEventInterface,
  EndDocumentSSEEventInterface,
  MessageSSEEventInterface,
  SSEMessage,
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

/**
 * Imperative event resolver interface for programmatically emitting SSE events.
 */
export interface SSEResolver {
  startDocument(): void
  endDocument(): void
  message(message: SSEMessage | string): void
  comment(comment: string): void
  close(): void
}
