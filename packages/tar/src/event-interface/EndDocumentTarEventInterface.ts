import type { EndDocumentSAEventInterface } from "@simple-api-stream/core";

/**
 * Event emitted at the end of a TAR archive stream.
 */
export interface EndDocumentTarEventInterface
  extends EndDocumentSAEventInterface, AsyncDisposable {}
