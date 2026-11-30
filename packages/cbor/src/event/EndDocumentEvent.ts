import { EndDocumentEvent as BaseEndDocumentEvent } from "@simple-api-stream/core";
import type { EndDocumentSACBEventInterface } from "../event-interface/index.js";

/**
 * Concrete SACB event marking the end of a CBOR document.
 */
export class EndDocumentEvent extends BaseEndDocumentEvent implements EndDocumentSACBEventInterface {
  constructor() {
    super();
  }
}
