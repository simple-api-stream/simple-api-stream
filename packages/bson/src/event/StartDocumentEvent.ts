import type { StartDocumentSABEventInterface } from "../event-interface/index.js";
import { SABEvent } from "./SABEvent.js";

/**
 * Document kind identifier for SAB (`"bson"`) start-document events.
 */
export const BSON_DOCUMENT_KIND = "bson";

/**
 * Concrete SAB event marking the start of a BSON document stream.
 */
export class StartDocumentEvent
  extends SABEvent<"startDocument">
  implements StartDocumentSABEventInterface {
  kind: typeof BSON_DOCUMENT_KIND = BSON_DOCUMENT_KIND;

  constructor() {
    super("startDocument");
  }
}
