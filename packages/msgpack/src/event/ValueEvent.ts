import { SAMPEvent } from "./SAMPEvent.js";

/**
 * Event name constant for MessagePack primitive value events.
 */
export const SAMP_VALUE_EVENT_TYPE = "value";

/**
 * Base event class for MessagePack primitive value events.
 */
export class ValueEvent<VT extends string> extends SAMPEvent<typeof SAMP_VALUE_EVENT_TYPE> {
  readonly type: VT;

  /**
   * @param type Primitive value type discriminant.
   */
  constructor(type: VT) {
    super(SAMP_VALUE_EVENT_TYPE);
    this.type = type;
  }
}
