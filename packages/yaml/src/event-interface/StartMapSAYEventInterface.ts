import type { SAY_START_MAP_EVENT_TYPE } from "../event/StartMapEvent.js";

/**
 * Interface for the start of a YAML map / mapping (block or flow `{ ... }`).
 */
export interface StartMapSAYEventInterface {
  name: typeof SAY_START_MAP_EVENT_TYPE
  flow?: boolean
  anchor?: string
  tag?: string
}
