import type { CommentSATEventInterface } from "../event-interface/index.js";
import { SATEvent } from "./SATEvent.js";

/**
 * Event class representing a TOML comment (`# ...`).
 */
export class CommentEvent extends SATEvent<"comment"> implements CommentSATEventInterface {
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
