import type { StartMapSAYEventInterface } from "../event-interface/index.js";
import { SAYEvent } from "./SAYEvent.js";

export const SAY_START_MAP_EVENT_TYPE = "startMap";

export type CollectionEventOptions = {
  flow?: boolean
  anchor?: string
  tag?: string
};

/**
 * Event class representing the start of a YAML map (mapping).
 */
export class StartMapEvent extends SAYEvent<typeof SAY_START_MAP_EVENT_TYPE> implements StartMapSAYEventInterface {
  declare flow?: boolean;
  declare anchor?: string;
  declare tag?: string;
  constructor(options?: CollectionEventOptions) {
    super(SAY_START_MAP_EVENT_TYPE);
    if (options?.flow !== undefined) this.flow = options.flow;
    if (options?.anchor !== undefined) this.anchor = options.anchor;
    if (options?.tag !== undefined) this.tag = options.tag;
  }
}
