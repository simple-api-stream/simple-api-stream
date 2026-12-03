import type { SSEMessage } from "../event-interface/index.js";

/**
 * Imperative event resolver interface for programmatically emitting SSE events.
 */
export interface SSEResolver {
  startDocument(): void
  endDocument(): void
  /**
   * Emits an `SSEMessageEvent`.
   * @param message Message payload object or raw `data` string.
   */
  message(message: SSEMessage | string): void
  /**
   * Emits a `CommentEvent`.
   * @param comment Comment text (without the leading `:`).
   */
  comment(comment: string): void
  close(): void
}
