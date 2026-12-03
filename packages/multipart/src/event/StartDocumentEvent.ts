import { StartDocumentEvent as BaseStartDocumentEvent } from "@simple-api-stream/core";
import type { StartDocumentMultipartEventInterface } from "../event-interface/index.js";

/**
 * Document kind discriminator for multipart (`"multipart"`) start-document events.
 */
export const MULTIPART_DOCUMENT_KIND = "multipart";

/**
 * Event class representing the start of a multipart stream (`kind: "multipart"`).
 */
export class StartDocumentEvent
  extends BaseStartDocumentEvent<typeof MULTIPART_DOCUMENT_KIND>
  implements StartDocumentMultipartEventInterface {
  constructor() {
    super(MULTIPART_DOCUMENT_KIND);
  }

  async [Symbol.asyncDispose](): Promise<void> {}
}
