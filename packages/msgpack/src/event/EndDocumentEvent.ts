import type { EndDocumentSAMPEventInterface } from "../event-interface/index.js";
import { SAMPEvent } from "./SAMPEvent.js";

/**
 * Concrete SAMP event marking the end of a MessagePack document.
 */
export class EndDocumentEvent extends SAMPEvent<"endDocument"> implements EndDocumentSAMPEventInterface {
  constructor() {
    super("endDocument");
  }
}
