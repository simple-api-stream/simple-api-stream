import type { ValueJavaScriptSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event carrying a BSON JavaScript code value (type `0x0D`).
 */
export class ValueJavaScriptEvent extends SABEvent<"valueJavaScript"> implements ValueJavaScriptSABEventInterface {
  code: string;
  /**
   * Creates a new `ValueJavaScriptEvent`.
   *
   * @param code JavaScript source string.
   */
  constructor(code: string) {
    super("valueJavaScript");
    this.code = code;
  }
}
