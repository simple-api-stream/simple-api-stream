import type { EndArraySAYEventInterface } from "../event-interface/index.js";
import { SAYEvent } from "./SAYEvent.js";

export const SAY_END_ARRAY_EVENT_TYPE = "endArray";

/**
 * Event class representing the end of a YAML array (sequence).
 */
export class EndArrayEvent extends SAYEvent<typeof SAY_END_ARRAY_EVENT_TYPE> implements EndArraySAYEventInterface {
  constructor() {
    super(SAY_END_ARRAY_EVENT_TYPE);
  }
}
