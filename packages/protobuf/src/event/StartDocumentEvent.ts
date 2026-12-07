import type { StartDocumentSAPBEventInterface } from "../event-interface/index.js";
import { SAPBEvent } from "./SAPBEvent.js";

/**
 * Document kind identifier for SAPB (`"protobuf"`) start-document events.
 */
export const PROTOBUF_DOCUMENT_KIND = "protobuf";

/**
 * Concrete SAPB event marking the start of a Protobuf document stream.
 */
export class StartDocumentEvent
  extends SAPBEvent<"startDocument">
  implements StartDocumentSAPBEventInterface {
  kind: typeof PROTOBUF_DOCUMENT_KIND = PROTOBUF_DOCUMENT_KIND;

  constructor() {
    super("startDocument");
  }
}
