import type { EndDocumentSAEventInterface } from "@simple-api-stream/core";

/**
 * Event emitted at the end of a multipart document stream.
 */
export interface EndDocumentMultipartEventInterface extends EndDocumentSAEventInterface, AsyncDisposable {}
