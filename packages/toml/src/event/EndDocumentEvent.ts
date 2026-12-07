import type { EndDocumentSATEventInterface } from "../event-interface/index.js";
import { SATEvent } from "./SATEvent.js";

/**
 * Event class representing the end of a TOML document.
 */
export class EndDocumentEvent extends SATEvent<"endDocument"> implements EndDocumentSATEventInterface {
  constructor() {
    super("endDocument");
  }
}
