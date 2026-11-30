import type { SAJ_START_MAP_EVENT_TYPE } from "../event/StartMapEvent.js";

/**
 * Interface representing the start of a JSON map (object) event.
 */
export interface StartMapSAJEventInterface {
  name: typeof SAJ_START_MAP_EVENT_TYPE
}
