import type { ValueNullSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event representing a BSON null value (type `0x0A`).
 */
export class ValueNullEvent extends SABEvent<"valueNull"> implements ValueNullSABEventInterface {
  constructor() {
    super("valueNull");
  }
}
