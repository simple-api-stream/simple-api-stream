import type { StartDocumentSATEventInterface } from "../event-interface/index.js";
import { SATEvent } from "./SATEvent.js";

/**
 * Document kind identifier for SAT (`"toml"`) start-document events.
 */
export const SAT_START_DOCUMENT_EVENT_KIND = "toml";

/**
 * Event class representing the start of a TOML document.
 */
export class StartDocumentEvent extends SATEvent<"startDocument"> implements StartDocumentSATEventInterface {
  kind: typeof SAT_START_DOCUMENT_EVENT_KIND = SAT_START_DOCUMENT_EVENT_KIND;

  constructor() {
    super("startDocument");
  }
}
