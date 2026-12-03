import { StartDocumentEvent as BaseStartDocumentEvent } from "@simple-api-stream/core";
import type { StartDocumentSABEventInterface } from "../event-interface/index.js";

/**
 * Document kind identifier for SAB (`"bson"`) start-document events.
 */
export const BSON_DOCUMENT_KIND = "bson";

/**
 * Concrete SAB event marking the start of a BSON document stream.
 */
export class StartDocumentEvent
  extends BaseStartDocumentEvent<typeof BSON_DOCUMENT_KIND>
  implements StartDocumentSABEventInterface {
  constructor() {
    super(BSON_DOCUMENT_KIND);
  }
}
