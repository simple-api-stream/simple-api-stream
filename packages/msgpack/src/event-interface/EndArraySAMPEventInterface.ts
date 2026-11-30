import type { SAMP_END_ARRAY_EVENT_TYPE } from "../event/EndArrayEvent.js";

/**
 * SAMP event emitted when a MessagePack array ends.
 */
export interface EndArraySAMPEventInterface {
  name: typeof SAMP_END_ARRAY_EVENT_TYPE
}
