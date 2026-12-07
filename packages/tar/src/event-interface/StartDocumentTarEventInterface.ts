import type { StartDocumentSAEventInterface } from "@simple-api-stream/core";

/**
 * Event emitted at the start of a TAR archive stream.
 */
export interface StartDocumentTarEventInterface
  extends StartDocumentSAEventInterface<"tar">, AsyncDisposable {
  readonly kind: "tar"
}
