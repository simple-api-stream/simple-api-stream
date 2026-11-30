import type { SACB_TAG_EVENT_TYPE } from "../event/TagEvent.js";

/**
 * SACB event representing a CBOR semantic tag (Major Type 6) applied to the immediately following item.
 */
export interface TagSACBEventInterface {
  name: typeof SACB_TAG_EVENT_TYPE
  /** Unsigned tag number (`number` when `<= Number.MAX_SAFE_INTEGER`, otherwise `bigint`). */
  tag: number | bigint
}
