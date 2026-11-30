import type { StartDocumentSAEventInterface } from "@simple-api-stream/core";
import type { SACB_START_DOCUMENT_EVENT_KIND } from "../event/StartDocumentEvent.js";

/**
 * SACB event emitted at the beginning of a CBOR document.
 */
export type StartDocumentSACBEventInterface = StartDocumentSAEventInterface<typeof SACB_START_DOCUMENT_EVENT_KIND>;
