import type { EndDocumentSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Concrete SAB event marking the end of a BSON document stream.
 */
export class EndDocumentEvent extends SABEvent<"endDocument"> implements EndDocumentSABEventInterface {
  constructor() {
    super("endDocument");
  }
}
