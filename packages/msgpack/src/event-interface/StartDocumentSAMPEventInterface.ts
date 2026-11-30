import type { StartDocumentSAEventInterface } from "@simple-api-stream/core";
import type { SAMP_START_DOCUMENT_EVENT_KIND } from "../event/StartDocumentEvent.js";

/**
 * SAMP event emitted at the beginning of a MessagePack document.
 */
export type StartDocumentSAMPEventInterface = StartDocumentSAEventInterface<typeof SAMP_START_DOCUMENT_EVENT_KIND>;
