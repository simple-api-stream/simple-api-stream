import type { EndDocumentSAPBEventInterface } from "../event-interface/index.js";
import { SAPBEvent } from "./SAPBEvent.js";

/**
 * Concrete SAPB event marking the end of a Protobuf document stream.
 */
export class EndDocumentEvent extends SAPBEvent<"endDocument"> implements EndDocumentSAPBEventInterface {
  constructor() {
    super("endDocument");
  }
}
