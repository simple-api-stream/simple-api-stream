import type { StartDocumentSAEventInterface } from "@simple-api-stream/core";

/**
 * Event emitted at the start of an `application/x-www-form-urlencoded` document stream.
 */
export interface StartDocumentSAUEventInterface extends StartDocumentSAEventInterface<"urlencoded"> {
  readonly kind: "urlencoded"
}
