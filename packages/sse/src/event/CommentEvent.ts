import type { CommentSSEEventInterface } from "../event-interface/index.js";
import { SSEEvent } from "./SSEEvent.js";

/**
 * Event class representing an SSE comment (`: ...`).
 */
export class CommentEvent extends SSEEvent<"comment"> implements CommentSSEEventInterface {
  comment: string;
  /**
   * Creates a new `CommentEvent`.
   * @param comment The comment text.
   */
  constructor(comment: string) {
    super("comment");
    this.comment = comment;
  }
}
