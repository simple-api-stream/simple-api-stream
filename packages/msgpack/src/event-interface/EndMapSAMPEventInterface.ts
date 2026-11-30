import type { SAMP_END_MAP_EVENT_TYPE } from "../event/EndMapEvent.js";

/**
 * SAMP event emitted when a MessagePack map ends.
 */
export interface EndMapSAMPEventInterface {
  name: typeof SAMP_END_MAP_EVENT_TYPE
}
