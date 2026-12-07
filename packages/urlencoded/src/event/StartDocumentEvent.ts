import { StartDocumentEvent as BaseStartDocumentEvent } from "@simple-api-stream/core";
import type { StartDocumentSAUEventInterface } from "../event-interface/index.js";

/**
 * Document kind identifier for SAU (`"urlencoded"`) start-document events.
 */
export const URLENCODED_DOCUMENT_KIND = "urlencoded";

/**
 * Concrete SAU event marking the start of an `application/x-www-form-urlencoded` document stream.
 */
export class StartDocumentEvent
  extends BaseStartDocumentEvent<typeof URLENCODED_DOCUMENT_KIND>
  implements StartDocumentSAUEventInterface {
  constructor() {
    super(URLENCODED_DOCUMENT_KIND);
  }
}
