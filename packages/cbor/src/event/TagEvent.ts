import type { TagSACBEventInterface } from "../event-interface/index.js";
import { SACBEvent } from "./SACBEvent.js";

/**
 * Event name constant for CBOR semantic tag events.
 */
export const SACB_TAG_EVENT_TYPE = "tag";

/**
 * Concrete SACB event representing a CBOR semantic tag.
 */
export class TagEvent extends SACBEvent<typeof SACB_TAG_EVENT_TYPE> implements TagSACBEventInterface {
  tag: number | bigint;

  /**
   * @param tag CBOR semantic tag number.
   */
  constructor(tag: number | bigint) {
    super(SACB_TAG_EVENT_TYPE);
    this.tag = tag;
  }
}
