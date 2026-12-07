import type { StartDocumentSAUEventInterface } from "../event-interface/index.js";
import { SAUEvent } from "./SAUEvent.js";

/**
 * Document kind identifier for SAU (`"urlencoded"`) start-document events.
 */
export const URLENCODED_DOCUMENT_KIND = "urlencoded";

/**
 * Concrete SAU event marking the start of an `application/x-www-form-urlencoded` document stream.
 */
export class StartDocumentEvent
  extends SAUEvent<"startDocument">
  implements StartDocumentSAUEventInterface {
  kind: typeof URLENCODED_DOCUMENT_KIND = URLENCODED_DOCUMENT_KIND;

  constructor() {
    super("startDocument");
  }
}
