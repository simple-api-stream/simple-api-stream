import type { StartDocumentSAEventInterface } from "@simple-api-stream/core";

/**
 * Event emitted at the start of a multipart document stream (`kind: "multipart"`).
 */
export interface StartDocumentMultipartEventInterface extends StartDocumentSAEventInterface<"multipart">, AsyncDisposable {}
