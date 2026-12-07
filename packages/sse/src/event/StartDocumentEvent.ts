import type { StartDocumentSSEEventInterface } from "../event-interface/index.js";
import { SSEEvent } from "./SSEEvent.js";

/**
 * Document kind discriminator for SSE (`"sse"`) start-document events.
 */
export const SSE_DOCUMENT_KIND = "sse";

/**
 * Event class representing the start of an SSE stream (`kind: "sse"`).
 */
export class StartDocumentEvent extends SSEEvent<"startDocument"> implements StartDocumentSSEEventInterface {
  kind: typeof SSE_DOCUMENT_KIND = SSE_DOCUMENT_KIND;

  constructor() {
    super("startDocument");
  }
}
