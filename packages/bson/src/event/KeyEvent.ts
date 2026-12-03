import type { KeySABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON document element key (e_name).
 */
export class KeyEvent extends SABEvent<"key"> implements KeySABEventInterface {
  value: string;
  /**
   * Creates a new `KeyEvent`.
   *
   * @param value Document element key string.
   */
  constructor(value: string) {
    super("key");
    this.value = value;
  }
}
