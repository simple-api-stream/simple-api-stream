import type { StartCodeWithScopeSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event marking the start of a deprecated BSON JavaScript code-with-scope value (type `0x0F`).
 */
export class StartCodeWithScopeEvent extends SABEvent<"startCodeWithScope"> implements StartCodeWithScopeSABEventInterface {
  code: string;
  /**
   * Creates a new `StartCodeWithScopeEvent`.
   *
   * @param code JavaScript source string.
   */
  constructor(code: string) {
    super("startCodeWithScope");
    this.code = code;
  }
}
