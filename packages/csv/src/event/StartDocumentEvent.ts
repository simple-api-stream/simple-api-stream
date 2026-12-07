import type { StartDocumentSACEventInterface } from "../event-interface/index.js";
import { SACEvent } from "./SACEvent.js";

/**
 * Document kind constant for SAC document start events.
 */
export const SAC_START_DOCUMENT_EVENT_KIND = "csv";

/**
 * Event class representing the start of a CSV document.
 */
export class StartDocumentEvent extends SACEvent<"startDocument"> implements StartDocumentSACEventInterface {
  kind: typeof SAC_START_DOCUMENT_EVENT_KIND = SAC_START_DOCUMENT_EVENT_KIND;

  constructor() {
    super("startDocument");
  }
}
