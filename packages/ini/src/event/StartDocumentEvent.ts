import type { StartDocumentSAIEventInterface } from "../event-interface/index.js";
import { SAIEvent } from "./SAIEvent.js";

/**
 * Document kind identifier for SAI (`"ini"`) start-document events.
 */
export const SAI_START_DOCUMENT_EVENT_KIND = "ini";

/**
 * Event class representing the start of an INI document.
 */
export class StartDocumentEvent extends SAIEvent<"startDocument"> implements StartDocumentSAIEventInterface {
  kind: typeof SAI_START_DOCUMENT_EVENT_KIND = SAI_START_DOCUMENT_EVENT_KIND;

  constructor() {
    super("startDocument");
  }
}
