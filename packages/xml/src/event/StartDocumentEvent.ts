import type { StartDocumentSAXEventInterface } from "../event-interface/index.js";
import { SAXEvent } from "./SAXEvent.js";

/**
 * Document kind constant for SAX document start events.
 */
export const SAX_START_DOCUMENT_EVENT_KIND = "xml";

/**
 * Event class representing the start of an XML document.
 */
export class StartDocumentEvent extends SAXEvent<"startDocument"> implements StartDocumentSAXEventInterface {
  kind: typeof SAX_START_DOCUMENT_EVENT_KIND = SAX_START_DOCUMENT_EVENT_KIND;

  constructor() {
    super("startDocument");
  }
}
