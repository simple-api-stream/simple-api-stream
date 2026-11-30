import type { SAY_END_ARRAY_EVENT_TYPE } from "../event/EndArrayEvent.js";

/**
 * Interface for the end of a YAML array / sequence.
 */
export interface EndArraySAYEventInterface {
  name: typeof SAY_END_ARRAY_EVENT_TYPE
}
