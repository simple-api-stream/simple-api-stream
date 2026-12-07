import type { EndDocumentSSEEventInterface } from "../event-interface/index.js";
import { SSEEvent } from "./SSEEvent.js";

/**
 * Event class representing the end of an SSE stream.
 */
export class EndDocumentEvent extends SSEEvent<"endDocument"> implements EndDocumentSSEEventInterface {
  constructor() {
    super("endDocument");
  }
}
