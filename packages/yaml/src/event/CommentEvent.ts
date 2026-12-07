import type { CommentSAYEventInterface } from "../event-interface/index.js";
import { SAYEvent } from "./SAYEvent.js";

/**
 * Event class representing a YAML comment (`# ...`).
 */
export class CommentEvent extends SAYEvent<"comment"> implements CommentSAYEventInterface {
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
