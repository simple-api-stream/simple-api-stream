import type { EndDocumentSAXEventInterface } from "../event-interface/index.js";
import { SAXEvent } from "./SAXEvent.js";

/**
 * Event class representing the end of an XML document.
 */
export class EndDocumentEvent extends SAXEvent<"endDocument"> implements EndDocumentSAXEventInterface {
  constructor() {
    super("endDocument");
  }
}
