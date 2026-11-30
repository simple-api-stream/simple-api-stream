import { StartDocumentEvent as BaseStartDocumentEvent } from "@simple-api-stream/core";
import type { StartDocumentSACBEventInterface } from "../event-interface/index.js";

/**
 * Document kind identifier for SACB (`"cbor"`) start-document events.
 */
export const SACB_START_DOCUMENT_EVENT_KIND = "cbor";

/**
 * Concrete SACB event marking the start of a CBOR document.
 */
export class StartDocumentEvent extends BaseStartDocumentEvent<typeof SACB_START_DOCUMENT_EVENT_KIND> implements StartDocumentSACBEventInterface {
  constructor() {
    super(SACB_START_DOCUMENT_EVENT_KIND);
  }
}
