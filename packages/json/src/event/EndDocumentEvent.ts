import type { EndDocumentSAJEventInterface } from "../event-interface/index.js";
import { SAJEvent } from "./SAJEvent.js";

/**
 * Event class representing the end of a JSON document.
 */
export class EndDocumentEvent extends SAJEvent<"endDocument"> implements EndDocumentSAJEventInterface {
  constructor() {
    super("endDocument");
  }
}
