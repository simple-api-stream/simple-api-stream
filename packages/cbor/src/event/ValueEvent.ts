import { SACBEvent } from "./SACBEvent.js";

/**
 * Event name constant for CBOR primitive value events.
 */
export const SACB_VALUE_EVENT_TYPE = "value";

/**
 * Base event class for CBOR primitive value events.
 */
export class ValueEvent<VT extends string> extends SACBEvent<typeof SACB_VALUE_EVENT_TYPE> {
  readonly type: VT;

  /**
   * @param type Primitive value type discriminant.
   */
  constructor(type: VT) {
    super(SACB_VALUE_EVENT_TYPE);
    this.type = type;
  }
}
