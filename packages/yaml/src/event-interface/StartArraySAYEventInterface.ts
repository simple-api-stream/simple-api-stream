import type { SAY_START_ARRAY_EVENT_TYPE } from "../event/StartArrayEvent.js";

/**
 * Interface for the start of a YAML array / sequence (block or flow `[ ... ]`).
 */
export interface StartArraySAYEventInterface {
  name: typeof SAY_START_ARRAY_EVENT_TYPE
  flow?: boolean
  anchor?: string
  tag?: string
}
