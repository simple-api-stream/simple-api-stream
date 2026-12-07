import type { EndDocumentSACBEventInterface } from "../event-interface/index.js";
import { SACBEvent } from "./SACBEvent.js";

/**
 * Concrete SACB event marking the end of a CBOR document.
 */
export class EndDocumentEvent extends SACBEvent<"endDocument"> implements EndDocumentSACBEventInterface {
  constructor() {
    super("endDocument");
  }
}
