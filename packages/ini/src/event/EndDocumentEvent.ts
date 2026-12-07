import type { EndDocumentSAIEventInterface } from "../event-interface/index.js";
import { SAIEvent } from "./SAIEvent.js";

/**
 * Event class representing the end of an INI document.
 */
export class EndDocumentEvent extends SAIEvent<"endDocument"> implements EndDocumentSAIEventInterface {
  constructor() {
    super("endDocument");
  }
}
