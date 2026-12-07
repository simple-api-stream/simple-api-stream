import type { StartDocumentSAYEventInterface } from "../event-interface/index.js";
import { SAYEvent } from "./SAYEvent.js";

/**
 * Document kind identifier for SAY (`"yaml"`) start-document events.
 */
export const SAY_START_DOCUMENT_EVENT_KIND = "yaml";

/**
 * Event class representing the start of a YAML document.
 */
export class StartDocumentEvent extends SAYEvent<"startDocument"> implements StartDocumentSAYEventInterface {
  kind: typeof SAY_START_DOCUMENT_EVENT_KIND = SAY_START_DOCUMENT_EVENT_KIND;

  constructor() {
    super("startDocument");
  }
}
