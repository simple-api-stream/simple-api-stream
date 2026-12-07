import type { StartDocumentTarEventInterface } from "../event-interface/index.js";
import { TarEvent } from "./TarEvent.js";

/**
 * Document kind identifier for TAR (`"tar"`) start-document events.
 */
export const TAR_DOCUMENT_KIND = "tar";

/**
 * Concrete event marking the start of a TAR archive stream.
 */
export class StartDocumentEvent
  extends TarEvent<"startDocument">
  implements StartDocumentTarEventInterface {
  kind: typeof TAR_DOCUMENT_KIND = TAR_DOCUMENT_KIND;

  constructor() {
    super("startDocument");
  }
}
