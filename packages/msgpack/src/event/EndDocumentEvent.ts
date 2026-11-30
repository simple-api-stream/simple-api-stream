import { EndDocumentEvent as BaseEndDocumentEvent } from "@simple-api-stream/core";
import type { EndDocumentSAMPEventInterface } from "../event-interface/index.js";

/**
 * Concrete SAMP event marking the end of a MessagePack document.
 */
export class EndDocumentEvent extends BaseEndDocumentEvent implements EndDocumentSAMPEventInterface {
  constructor() {
    super();
  }
}
