import { StartDocumentEvent as BaseStartDocumentEvent } from "@simple-api-stream/core";
import type { StartDocumentSAPBEventInterface } from "../event-interface/index.js";

/**
 * Document kind identifier for SAPB (`"protobuf"`) start-document events.
 */
export const PROTOBUF_DOCUMENT_KIND = "protobuf";

/**
 * Concrete SAPB event marking the start of a Protobuf document stream.
 */
export class StartDocumentEvent
  extends BaseStartDocumentEvent<typeof PROTOBUF_DOCUMENT_KIND>
  implements StartDocumentSAPBEventInterface {
  constructor() {
    super(PROTOBUF_DOCUMENT_KIND);
  }
}
