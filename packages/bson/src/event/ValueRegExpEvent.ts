import type { ValueRegExpSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON regular expression value (type `0x0B`).
 */
export class ValueRegExpEvent extends SABEvent<"valueRegExp"> implements ValueRegExpSABEventInterface {
  pattern: string;
  options: string;
  /**
   * Creates a new `ValueRegExpEvent`.
   *
   * @param pattern Regular expression pattern string.
   * @param options Regular expression flags string.
   */
  constructor(pattern: string, options: string) {
    super("valueRegExp");
    this.pattern = pattern;
    this.options = options;
  }
}
