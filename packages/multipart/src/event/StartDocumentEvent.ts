import type { StartDocumentMultipartEventInterface } from "../event-interface/index.js";
import { MultipartEvent } from "./MultipartEvent.js";

/**
 * Document kind discriminator for multipart (`"multipart"`) start-document events.
 */
export const MULTIPART_DOCUMENT_KIND = "multipart";

/**
 * Event class representing the start of a multipart stream (`kind: "multipart"`).
 */
export class StartDocumentEvent
  extends MultipartEvent<"startDocument">
  implements StartDocumentMultipartEventInterface {
  kind: typeof MULTIPART_DOCUMENT_KIND = MULTIPART_DOCUMENT_KIND;

  constructor() {
    super("startDocument");
  }
}
