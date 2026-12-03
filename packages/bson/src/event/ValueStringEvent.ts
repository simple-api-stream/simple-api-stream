import type { ValueStringSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON UTF-8 string value (type `0x02`).
 */
export class ValueStringEvent extends SABEvent<"valueString"> implements ValueStringSABEventInterface {
  value: string;
  /**
   * Creates a new `ValueStringEvent`.
   *
   * @param value UTF-8 string value.
   */
  constructor(value: string) {
    super("valueString");
    this.value = value;
  }
}
