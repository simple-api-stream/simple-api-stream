import type { SAJ_END_MAP_EVENT_TYPE } from "../event/EndMapEvent.js";

/**
 * Interface representing the end of a JSON map (object) event.
 */
export interface EndMapSAJEventInterface {
  name: typeof SAJ_END_MAP_EVENT_TYPE
}
