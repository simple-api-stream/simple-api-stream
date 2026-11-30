import type { EndArraySAMPEventInterface } from "../event-interface/index.js";
import { SAMPEvent } from "./SAMPEvent.js";

/**
 * Event name constant for MessagePack array end events.
 */
export const SAMP_END_ARRAY_EVENT_TYPE = "endArray";

/**
 * Concrete SAMP event marking the end of a MessagePack array.
 */
export class EndArrayEvent extends SAMPEvent<typeof SAMP_END_ARRAY_EVENT_TYPE> implements EndArraySAMPEventInterface {
  constructor() {
    super(SAMP_END_ARRAY_EVENT_TYPE);
  }
}
