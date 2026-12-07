import type { EndDocumentSAYEventInterface } from "../event-interface/index.js";
import { SAYEvent } from "./SAYEvent.js";

/**
 * Event class representing the end of a YAML document.
 */
export class EndDocumentEvent extends SAYEvent<"endDocument"> implements EndDocumentSAYEventInterface {
  constructor() {
    super("endDocument");
  }
}
