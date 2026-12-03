import type { StartArraySAYEventInterface } from "../event-interface/index.js";
import type { CollectionEventOptions } from "./StartMapEvent.js";
import { SAYEvent } from "./SAYEvent.js";

/**
 * Event name constant for YAML start-array events (`"startArray"`).
 */
export const SAY_START_ARRAY_EVENT_TYPE = "startArray";

/**
 * Event class representing the start of a YAML array (sequence).
 */
export class StartArrayEvent extends SAYEvent<typeof SAY_START_ARRAY_EVENT_TYPE> implements StartArraySAYEventInterface {
  declare flow?: boolean;
  declare anchor?: string;
  declare tag?: string;
  /**
   * Creates a new `StartArrayEvent`.
   * @param options Optional collection metadata such as flow style, anchor, and tag.
   */
  constructor(options?: CollectionEventOptions) {
    super(SAY_START_ARRAY_EVENT_TYPE);
    if (options?.flow !== undefined) this.flow = options.flow;
    if (options?.anchor !== undefined) this.anchor = options.anchor;
    if (options?.tag !== undefined) this.tag = options.tag;
  }
}
