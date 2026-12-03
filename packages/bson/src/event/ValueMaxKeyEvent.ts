import type { ValueMaxKeySABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event representing a BSON MaxKey sentinel value (type `0x7F`).
 */
export class ValueMaxKeyEvent extends SABEvent<"valueMaxKey"> implements ValueMaxKeySABEventInterface {
  constructor() {
    super("valueMaxKey");
  }
}
