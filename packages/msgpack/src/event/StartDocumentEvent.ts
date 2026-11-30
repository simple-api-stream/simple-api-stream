import { StartDocumentEvent as BaseStartDocumentEvent } from "@simple-api-stream/core";
import type { StartDocumentSAMPEventInterface } from "../event-interface/index.js";

/**
 * Document kind identifier for SAMP (`"msgpack"`) start-document events.
 */
export const SAMP_START_DOCUMENT_EVENT_KIND = "msgpack";

/**
 * Concrete SAMP event marking the start of a MessagePack document.
 */
export class StartDocumentEvent extends BaseStartDocumentEvent<typeof SAMP_START_DOCUMENT_EVENT_KIND> implements StartDocumentSAMPEventInterface {
  constructor() {
    super(SAMP_START_DOCUMENT_EVENT_KIND);
  }
}
