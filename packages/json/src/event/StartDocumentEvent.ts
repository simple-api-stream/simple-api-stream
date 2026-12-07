import type { StartDocumentSAJEventInterface } from "../event-interface/index.js";
import { SAJEvent } from "./SAJEvent.js";

/**
 * Document kind constant for SAJ document start events.
 */
export const SAJ_START_DOCUMENT_EVENT_KIND = "json";

/**
 * Event class representing the start of a JSON document.
 */
export class StartDocumentEvent extends SAJEvent<"startDocument"> implements StartDocumentSAJEventInterface {
  kind: typeof SAJ_START_DOCUMENT_EVENT_KIND = SAJ_START_DOCUMENT_EVENT_KIND;

  constructor() {
    super("startDocument");
  }
}
