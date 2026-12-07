import type { StartDocumentSAMPEventInterface } from "../event-interface/index.js";
import { SAMPEvent } from "./SAMPEvent.js";

/**
 * Document kind identifier for SAMP (`"msgpack"`) start-document events.
 */
export const SAMP_START_DOCUMENT_EVENT_KIND = "msgpack";

/**
 * Concrete SAMP event marking the start of a MessagePack document.
 */
export class StartDocumentEvent extends SAMPEvent<"startDocument"> implements StartDocumentSAMPEventInterface {
  kind: typeof SAMP_START_DOCUMENT_EVENT_KIND = SAMP_START_DOCUMENT_EVENT_KIND;

  constructor() {
    super("startDocument");
  }
}
