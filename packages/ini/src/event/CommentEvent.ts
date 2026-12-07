import type { CommentSAIEventInterface } from "../event-interface/index.js";
import { SAIEvent } from "./SAIEvent.js";

/**
 * Event name constant for INI comment events.
 */
export const SAI_COMMENT_EVENT_TYPE = "comment";

/**
 * Event class representing an INI comment (`; ...` or `# ...`).
 */
export class CommentEvent extends SAIEvent<typeof SAI_COMMENT_EVENT_TYPE> implements CommentSAIEventInterface {
  comment: string;
  declare prefix?: string;
  /**
   * Creates a new `CommentEvent`.
   * @param comment Comment text content.
   * @param prefix Optional comment prefix character (e.g., `";"` or `"#"`).
   */
  constructor(comment: string, prefix?: string) {
    super(SAI_COMMENT_EVENT_TYPE);
    this.comment = comment;
    if (prefix !== undefined) this.prefix = prefix;
  }
}
