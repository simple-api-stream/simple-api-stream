import type { SAY_END_MAP_EVENT_TYPE } from "../event/EndMapEvent.js";

/**
 * Interface for the end of a YAML map / mapping.
 */
export interface EndMapSAYEventInterface {
  name: typeof SAY_END_MAP_EVENT_TYPE
}
