import type { EndDocumentSAUEventInterface } from "../event-interface/index.js";
import { SAUEvent } from "./SAUEvent.js";

/**
 * Concrete SAU event marking the end of an `application/x-www-form-urlencoded` document stream.
 */
export class EndDocumentEvent extends SAUEvent<"endDocument"> implements EndDocumentSAUEventInterface {
  constructor() {
    super("endDocument");
  }
}
