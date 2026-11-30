import type { SACB_END_MAP_EVENT_TYPE } from "../event/EndMapEvent.js";

/**
 * SACB event emitted when a CBOR map ends.
 */
export interface EndMapSACBEventInterface {
  name: typeof SACB_END_MAP_EVENT_TYPE
}
