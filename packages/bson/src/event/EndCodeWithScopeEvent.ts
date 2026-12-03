import type { EndCodeWithScopeSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event marking the end of a deprecated BSON JavaScript code-with-scope value (type `0x0F`).
 */
export class EndCodeWithScopeEvent extends SABEvent<"endCodeWithScope"> implements EndCodeWithScopeSABEventInterface {
  constructor() {
    super("endCodeWithScope");
  }
}
