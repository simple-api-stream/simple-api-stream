import type { ValueMinKeySABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event representing a BSON MinKey sentinel value (type `0xFF`).
 */
export class ValueMinKeyEvent extends SABEvent<"valueMinKey"> implements ValueMinKeySABEventInterface {
  constructor() {
    super("valueMinKey");
  }
}
