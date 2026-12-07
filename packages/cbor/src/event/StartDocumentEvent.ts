import type { StartDocumentSACBEventInterface } from "../event-interface/index.js";
import { SACBEvent } from "./SACBEvent.js";

/**
 * Document kind identifier for SACB (`"cbor"`) start-document events.
 */
export const SACB_START_DOCUMENT_EVENT_KIND = "cbor";

/**
 * Concrete SACB event marking the start of a CBOR document.
 */
export class StartDocumentEvent extends SACBEvent<"startDocument"> implements StartDocumentSACBEventInterface {
  kind: typeof SACB_START_DOCUMENT_EVENT_KIND = SACB_START_DOCUMENT_EVENT_KIND;

  constructor() {
    super("startDocument");
  }
}
