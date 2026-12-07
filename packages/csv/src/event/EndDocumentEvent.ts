import type { EndDocumentSACEventInterface } from "../event-interface/index.js";
import { SACEvent } from "./SACEvent.js";

/**
 * Event class representing the end of a CSV document.
 */
export class EndDocumentEvent extends SACEvent<"endDocument"> implements EndDocumentSACEventInterface {
  constructor() {
    super("endDocument");
  }
}
