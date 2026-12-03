import type { ValueUndefinedSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event representing a deprecated BSON undefined value (type `0x06`).
 */
export class ValueUndefinedEvent extends SABEvent<"valueUndefined"> implements ValueUndefinedSABEventInterface {
  constructor() {
    super("valueUndefined");
  }
}
