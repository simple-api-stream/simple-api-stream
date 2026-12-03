import type { StartMapSAYEventInterface } from "../event-interface/index.js";
import { SAYEvent } from "./SAYEvent.js";

/**
 * Event name constant for YAML start-map events (`"startMap"`).
 */
export const SAY_START_MAP_EVENT_TYPE = "startMap";

/**
 * Optional metadata for constructing YAML collection start events (`StartMapEvent` / `StartArrayEvent`).
 */
export type CollectionEventOptions = {
  /** Whether the collection uses flow style (`{...}` / `[...]`) rather than block style. */
  flow?: boolean
  /** Optional YAML anchor name attached to the collection (without the leading `&`). */
  anchor?: string
  /** Optional YAML tag attached to the collection. */
  tag?: string
};

/**
 * Event class representing the start of a YAML map (mapping).
 */
export class StartMapEvent extends SAYEvent<typeof SAY_START_MAP_EVENT_TYPE> implements StartMapSAYEventInterface {
  declare flow?: boolean;
  declare anchor?: string;
  declare tag?: string;
  /**
   * Creates a new `StartMapEvent`.
   * @param options Optional collection metadata such as flow style, anchor, and tag.
   */
  constructor(options?: CollectionEventOptions) {
    super(SAY_START_MAP_EVENT_TYPE);
    if (options?.flow !== undefined) this.flow = options.flow;
    if (options?.anchor !== undefined) this.anchor = options.anchor;
    if (options?.tag !== undefined) this.tag = options.tag;
  }
}
